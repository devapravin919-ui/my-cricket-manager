const Player = require('../models/Player');
const Team = require('../models/Team');
const Match = require('../models/Match');
const { getNextSequenceId } = require('../models/Counter');
const { computeAllStatistics } = require('../services/statsService');
const { logActivity, computeFieldChanges } = require('../utils/activityLogger');

const TRACKED_PLAYER_FIELDS = [
  'fullName',
  'age',
  'mobileNumber',
  'area',
  'playingRole',
  'battingStyle',
  'bowlingStyle',
  'jerseyNumber',
  'gender',
  'notes'
];

exports.getPlayers = async (req, res, next) => {
  try {
    const { search = '', role = 'All' } = req.query;
    const query = {};

    if (search.trim()) {
      query.$or = [
        { fullName: { $regex: search.trim(), $options: 'i' } },
        { playerId: { $regex: search.trim(), $options: 'i' } },
        { area: { $regex: search.trim(), $options: 'i' } }
      ];
    }
    if (role && role !== 'All') {
      query.playingRole = role;
    }

    const players = await Player.find(query).sort({ createdAt: -1 }).lean();
    const { playerStatsMap } = await computeAllStatistics(null);

    const enriched = players.map((p) => {
      const stats = playerStatsMap.get(String(p._id));
      return {
        ...p,
        stats: stats
          ? {
              batting: stats.batting,
              bowling: stats.bowling,
              manOfTheMatchCount: stats.manOfTheMatchCount
            }
          : null
      };
    });

    res.json(enriched);
  } catch (err) {
    next(err);
  }
};

exports.getPlayerById = async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id).lean();
    if (!player) {
      return res.status(404).json({ message: 'Player not found' });
    }

    const [statsResult, teams] = await Promise.all([
      computeAllStatistics(null),
      Team.find({ players: player._id })
        .select('teamId name logo location')
        .lean()
    ]);

    const pStats = statsResult.playerStatsMap.get(String(player._id));

    res.json({
      ...player,
      teams,
      stats: pStats
        ? {
            batting: pStats.batting,
            bowling: pStats.bowling,
            performances: pStats.performances,
            manOfTheMatchCount: pStats.manOfTheMatchCount
          }
        : null
    });
  } catch (err) {
    next(err);
  }
};

exports.createPlayer = async (req, res, next) => {
  try {
    const {
      fullName,
      profilePhoto,
      age,
      mobileNumber,
      area,
      playingRole,
      battingStyle,
      bowlingStyle,
      jerseyNumber,
      notes,
      dateOfBirth,
      gender,
      assignToTeamId
    } = req.body;

    if (!fullName || !area || age === undefined || jerseyNumber === undefined) {
      return res.status(400).json({ message: 'Full name, age, area, and jersey number are required.' });
    }

    const normName = fullName.trim().toLowerCase();
    const normArea = area.trim().toLowerCase();

    const duplicateChecks = [{ normalizedName: normName, normalizedArea: normArea }];
    if (mobileNumber && mobileNumber.trim()) {
      duplicateChecks.push({ mobileNumber: mobileNumber.trim() });
    }
    const existing = await Player.findOne({
      $or: duplicateChecks
    });
    if (existing) {
      const reason =
        mobileNumber && existing.mobileNumber === mobileNumber.trim()
          ? `A player with mobile number "${mobileNumber.trim()}" already exists in your squad (${existing.fullName}).`
          : `Player "${fullName.trim()}" in "${area.trim()}" is already registered (${existing.playerId}).`;
      return res.status(409).json({ message: reason });
    }

    const playerId = await getNextSequenceId('player', 'PLY', 4);
    const player = await Player.create({
      playerId,
      fullName: fullName.trim(),
      profilePhoto: profilePhoto || '',
      age: Number(age),
      mobileNumber: mobileNumber ? mobileNumber.trim() : '',
      area: area.trim(),
      playingRole,
      battingStyle,
      bowlingStyle,
      jerseyNumber: Number(jerseyNumber),
      notes: notes ? notes.trim() : '',
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
      gender: gender || '',
      createdBy: req.user._id
    });

    if (assignToTeamId) {
      await Team.findByIdAndUpdate(
        assignToTeamId,
        { $addToSet: { players: player._id } }
      );
    }

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'PLAYER_CREATED',
      targetType: 'Player',
      targetId: player.playerId,
      team: assignToTeamId || null,
      summary: `Created player ${player.fullName} (${player.playerId})`,
      details: `Role: ${player.playingRole} | Area: ${player.area} | Jersey: #${player.jerseyNumber}`
    });

    res.status(201).json(player);
  } catch (err) {
    next(err);
  }
};

exports.updatePlayer = async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ message: 'Player not found' });
    }

    const beforeSnapshot = player.toObject();

    const {
      fullName,
      profilePhoto,
      age,
      mobileNumber,
      area,
      playingRole,
      battingStyle,
      bowlingStyle,
      jerseyNumber,
      notes,
      dateOfBirth,
      gender
    } = req.body;

    const nextName = (fullName ?? player.fullName).trim();
    const nextArea = (area ?? player.area).trim();
    const nextMobile = mobileNumber !== undefined ? mobileNumber.trim() : player.mobileNumber;

    const duplicateChecks = [
      { normalizedName: nextName.toLowerCase(), normalizedArea: nextArea.toLowerCase() }
    ];
    if (nextMobile) {
      duplicateChecks.push({ mobileNumber: nextMobile });
    }

    const duplicate = await Player.findOne({
      _id: { $ne: player._id },
      $or: duplicateChecks
    });

    if (duplicate) {
      return res.status(409).json({
        message: `Duplicate player detected (${duplicate.fullName} - ${duplicate.playerId}).`
      });
    }

    player.fullName = nextName;
    if (profilePhoto !== undefined) player.profilePhoto = profilePhoto;
    if (age !== undefined) player.age = Number(age);
    player.mobileNumber = nextMobile;
    player.area = nextArea;
    if (playingRole) player.playingRole = playingRole;
    if (battingStyle) player.battingStyle = battingStyle;
    if (bowlingStyle) player.bowlingStyle = bowlingStyle;
    if (jerseyNumber !== undefined) player.jerseyNumber = Number(jerseyNumber);
    if (notes !== undefined) player.notes = notes.trim();
    if (dateOfBirth !== undefined) {
      player.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
    }
    if (gender !== undefined) player.gender = gender;

    await player.save();

    const diff = computeFieldChanges(beforeSnapshot, player.toObject(), TRACKED_PLAYER_FIELDS);

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'PLAYER_UPDATED',
      targetType: 'Player',
      targetId: player.playerId,
      summary: `Updated player ${player.fullName} (${player.playerId})`,
      changes: diff.changes,
      details: diff.details || 'Updated profile photo or date of birth'
    });

    res.json(player);
  } catch (err) {
    next(err);
  }
};

exports.deletePlayer = async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id);
    if (!player) {
      return res.status(404).json({ message: 'Player not found' });
    }

    const matchCount = await Match.countDocuments({
      $or: [{ teamAPlayers: player._id }, { teamBPlayers: player._id }]
    });
    if (matchCount > 0) {
      return res.status(400).json({
        message: `Cannot delete ${player.fullName} because they appear in ${matchCount} recorded match(es). Delete those matches first or keep the player record.`
      });
    }

    await Team.updateMany(
      { players: player._id },
      { $pull: { players: player._id, playingXI: player._id } }
    );
    await Team.updateMany({ captain: player._id }, { $set: { captain: null } });
    await Team.updateMany({ wicketkeeper: player._id }, { $set: { wicketkeeper: null } });

    await player.deleteOne();

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'PLAYER_DELETED',
      targetType: 'Player',
      targetId: player.playerId,
      summary: `Deleted player ${player.fullName} (${player.playerId})`
    });

    res.json({ message: 'Player deleted successfully' });
  } catch (err) {
    next(err);
  }
};
