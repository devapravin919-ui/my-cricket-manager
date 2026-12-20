const Team = require('../models/Team');
const Player = require('../models/Player');
const Match = require('../models/Match');
const { getNextSequenceId } = require('../models/Counter');
const { computeAllStatistics } = require('../services/statsService');
const { logActivity, computeFieldChanges } = require('../utils/activityLogger');

function dedupeIds(arr = []) {
  return [...new Set((arr || []).map((id) => String(id)))];
}

exports.getTeams = async (req, res, next) => {
  try {
    const teams = await Team.find()
      .populate('players')
      .populate('captain', 'playerId fullName playingRole jerseyNumber profilePhoto')
      .populate('wicketkeeper', 'playerId fullName playingRole jerseyNumber profilePhoto')
      .populate('playingXI', 'playerId fullName playingRole jerseyNumber profilePhoto')
      .sort({ createdAt: -1 })
      .lean();

    const { teamStatsMap } = await computeAllStatistics(null);

    const enriched = teams.map((team) => ({
      ...team,
      stats: teamStatsMap.get(String(team._id)) || {
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        draws: 0,
        winRate: 0,
        totalRunsScored: 0,
        totalWicketsTaken: 0
      }
    }));

    res.json(enriched);
  } catch (err) {
    next(err);
  }
};

exports.getTeamById = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id)
      .populate('players')
      .populate('captain')
      .populate('wicketkeeper')
      .populate('playingXI')
      .lean();

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    const { teamStatsMap } = await computeAllStatistics(null);
    res.json({
      ...team,
      stats: teamStatsMap.get(String(team._id)) || null
    });
  } catch (err) {
    next(err);
  }
};

exports.createTeam = async (req, res, next) => {
  try {
    const { name, logo, location, players = [], captain, wicketkeeper, playingXI = [] } = req.body;

    if (!name || !location) {
      return res.status(400).json({ message: 'Team name and location are required.' });
    }

    const existing = await Team.findOne({
      normalizedName: name.trim().toLowerCase()
    });
    if (existing) {
      return res.status(409).json({ message: `A team named "${name.trim()}" already exists.` });
    }

    const uniquePlayerIds = dedupeIds(players);
    if (uniquePlayerIds.length > 0) {
      const foundCount = await Player.countDocuments({
        _id: { $in: uniquePlayerIds }
      });
      if (foundCount !== uniquePlayerIds.length) {
        return res.status(400).json({ message: 'One or more selected players were not found.' });
      }
    }

    const playerSet = new Set(uniquePlayerIds);
    const validCaptain = captain && playerSet.has(String(captain)) ? captain : null;
    const validWk = wicketkeeper && playerSet.has(String(wicketkeeper)) ? wicketkeeper : null;
    const validXI = dedupeIds(playingXI).filter((id) => playerSet.has(id)).slice(0, 11);

    const teamId = await getNextSequenceId('team', 'TEAM', 4);
    const team = await Team.create({
      teamId,
      name: name.trim(),
      logo: logo || '',
      location: location.trim(),
      players: uniquePlayerIds,
      captain: validCaptain,
      wicketkeeper: validWk,
      playingXI: validXI,
      createdBy: req.user._id
    });

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'TEAM_CREATED',
      targetType: 'Team',
      targetId: team.teamId,
      team: team._id,
      summary: `Created team ${team.name} (${team.teamId})`,
      details: `Location: ${team.location} | Squad size: ${uniquePlayerIds.length}`
    });

    const populated = await Team.findById(team._id)
      .populate('players')
      .populate('captain')
      .populate('wicketkeeper')
      .populate('playingXI');

    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
};

exports.updateTeam = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    const beforeSnapshot = {
      name: team.name,
      location: team.location,
      squadSize: team.players.length,
      xiSize: team.playingXI.length
    };

    const { name, logo, location, players, captain, wicketkeeper, playingXI } = req.body;

    if (name && name.trim().toLowerCase() !== team.normalizedName) {
      const dup = await Team.findOne({
        _id: { $ne: team._id },
        normalizedName: name.trim().toLowerCase()
      });
      if (dup) {
        return res.status(409).json({ message: `Team "${name.trim()}" already exists.` });
      }
      team.name = name.trim();
    }

    if (logo !== undefined) team.logo = logo;
    if (location !== undefined) team.location = location.trim();

    if (players !== undefined) {
      const uniquePlayerIds = dedupeIds(players);
      const foundCount = await Player.countDocuments({
        _id: { $in: uniquePlayerIds }
      });
      if (foundCount !== uniquePlayerIds.length) {
        return res.status(400).json({ message: 'One or more selected players were not found.' });
      }
      team.players = uniquePlayerIds;
    }

    const squadSet = new Set(team.players.map((id) => String(id)));

    if (captain !== undefined) {
      team.captain = captain && squadSet.has(String(captain)) ? captain : null;
    } else if (team.captain && !squadSet.has(String(team.captain))) {
      team.captain = null;
    }

    if (wicketkeeper !== undefined) {
      team.wicketkeeper = wicketkeeper && squadSet.has(String(wicketkeeper)) ? wicketkeeper : null;
    } else if (team.wicketkeeper && !squadSet.has(String(team.wicketkeeper))) {
      team.wicketkeeper = null;
    }

    if (playingXI !== undefined) {
      team.playingXI = dedupeIds(playingXI).filter((id) => squadSet.has(id)).slice(0, 11);
    } else {
      team.playingXI = team.playingXI.filter((id) => squadSet.has(String(id)));
    }

    await team.save();

    const afterSnapshot = {
      name: team.name,
      location: team.location,
      squadSize: team.players.length,
      xiSize: team.playingXI.length
    };
    const diff = computeFieldChanges(beforeSnapshot, afterSnapshot, ['name', 'location', 'squadSize', 'xiSize']);

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'TEAM_UPDATED',
      targetType: 'Team',
      targetId: team.teamId,
      team: team._id,
      summary: `Updated team ${team.name} (${team.teamId})`,
      changes: diff.changes,
      details: diff.details || 'Updated team captain, wicketkeeper, or logo'
    });

    const populated = await Team.findById(team._id)
      .populate('players')
      .populate('captain')
      .populate('wicketkeeper')
      .populate('playingXI');

    res.json(populated);
  } catch (err) {
    next(err);
  }
};

exports.addPlayerToTeam = async (req, res, next) => {
  try {
    const { playerId } = req.body;
    const [team, player] = await Promise.all([
      Team.findById(req.params.id),
      Player.findById(playerId)
    ]);
    if (!team) return res.status(404).json({ message: 'Team not found' });
    if (!player) {
      return res.status(404).json({ message: 'Player not found' });
    }

    const alreadyInTeam = team.players.some((id) => String(id) === String(player._id));
    if (alreadyInTeam) {
      return res.status(409).json({ message: `${player.fullName} is already in ${team.name}.` });
    }

    team.players.push(player._id);
    if (team.playingXI.length < 11) {
      team.playingXI.push(player._id);
    }
    await team.save();

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'TEAM_PLAYER_ADDED',
      targetType: 'Team',
      targetId: team.teamId,
      team: team._id,
      summary: `Added ${player.fullName} to team ${team.name}`
    });

    const populated = await Team.findById(team._id)
      .populate('players')
      .populate('captain')
      .populate('wicketkeeper')
      .populate('playingXI');

    res.json(populated);
  } catch (err) {
    next(err);
  }
};

exports.removePlayerFromTeam = async (req, res, next) => {
  try {
    const { id, playerId } = req.params;
    const team = await Team.findById(id);
    if (!team) return res.status(404).json({ message: 'Team not found' });

    team.players = team.players.filter((pid) => String(pid) !== String(playerId));
    team.playingXI = team.playingXI.filter((pid) => String(pid) !== String(playerId));
    if (team.captain && String(team.captain) === String(playerId)) {
      team.captain = null;
    }
    if (team.wicketkeeper && String(team.wicketkeeper) === String(playerId)) {
      team.wicketkeeper = null;
    }

    await team.save();

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'TEAM_PLAYER_REMOVED',
      targetType: 'Team',
      targetId: team.teamId,
      team: team._id,
      summary: `Removed a player from team ${team.name}`
    });

    const populated = await Team.findById(team._id)
      .populate('players')
      .populate('captain')
      .populate('wicketkeeper')
      .populate('playingXI');

    res.json(populated);
  } catch (err) {
    next(err);
  }
};

exports.deleteTeam = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    const matchCount = await Match.countDocuments({
      $or: [{ teamA: team._id }, { teamB: team._id }]
    });
    if (matchCount > 0) {
      return res.status(400).json({
        message: `Cannot delete ${team.name} because it is part of ${matchCount} match(es). Delete those matches first.`
      });
    }

    await team.deleteOne();

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'TEAM_DELETED',
      targetType: 'Team',
      targetId: team.teamId,
      summary: `Deleted team ${team.name} (${team.teamId})`
    });

    res.json({ message: 'Team deleted successfully' });
  } catch (err) {
    next(err);
  }
};
