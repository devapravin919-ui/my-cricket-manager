const Match = require('../models/Match');
const Team = require('../models/Team');
const Innings = require('../models/Innings');
const BallDelivery = require('../models/BallDelivery');
const { getNextSequenceId } = require('../models/Counter');
const { logActivity, computeFieldChanges } = require('../utils/activityLogger');

function resolveBattingAndBowlingTeams(match) {
  const teamAId = String(match.teamA._id || match.teamA);
  const teamBId = String(match.teamB._id || match.teamB);
  const tossWinnerId = String(match.tossWinner._id || match.tossWinner);

  let firstBattingTeam;
  let firstBowlingTeam;

  if (match.tossDecision === 'Bat') {
    firstBattingTeam = tossWinnerId;
    firstBowlingTeam = tossWinnerId === teamAId ? teamBId : teamAId;
  } else {
    firstBowlingTeam = tossWinnerId;
    firstBattingTeam = tossWinnerId === teamAId ? teamBId : teamAId;
  }

  return { firstBattingTeam, firstBowlingTeam };
}

exports.getMatches = async (req, res, next) => {
  try {
    const { status, search, teamId, startDate, endDate } = req.query;
    const query = {};

    if (status && status !== 'All') {
      query.status = status;
    }
    if (teamId) {
      query.$or = [{ teamA: teamId }, { teamB: teamId }];
    }
    if (search && search.trim()) {
      const s = search.trim();
      const searchCond = [
        { matchName: { $regex: s, $options: 'i' } },
        { matchId: { $regex: s, $options: 'i' } },
        { ground: { $regex: s, $options: 'i' } }
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchCond }];
        delete query.$or;
      } else {
        query.$or = searchCond;
      }
    }
    if (startDate || endDate) {
      query.matchDate = {};
      if (startDate) query.matchDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.matchDate.$lte = end;
      }
    }

    const matches = await Match.find(query)
      .populate('teamA', 'teamId name logo location')
      .populate('teamB', 'teamId name logo location')
      .populate('tossWinner', 'teamId name')
      .populate('result.winnerTeam', 'teamId name logo')
      .populate('result.playerOfTheMatch', 'playerId fullName playingRole')
      .sort({ matchDate: -1, createdAt: -1 })
      .lean();

    const matchIds = matches.map((m) => m._id);
    const innings = matchIds.length
      ? await Innings.find({ match: { $in: matchIds } })
          .select('match inningsNumber battingTeam bowlingTeam totalRuns totalWickets oversDisplay legalBalls status')
          .lean()
      : [];

    const inningsByMatch = new Map();
    for (const inn of innings) {
      const mid = String(inn.match);
      if (!inningsByMatch.has(mid)) inningsByMatch.set(mid, []);
      inningsByMatch.get(mid).push(inn);
    }

    const enriched = matches.map((m) => ({
      ...m,
      inningsSummary: (inningsByMatch.get(String(m._id)) || []).sort(
        (a, b) => a.inningsNumber - b.inningsNumber
      )
    }));

    res.json(enriched);
  } catch (err) {
    next(err);
  }
};

exports.getMatchById = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate('teamA')
      .populate('teamB')
      .populate('tossWinner', 'teamId name')
      .populate('teamAPlayers', 'playerId fullName jerseyNumber playingRole battingStyle bowlingStyle profilePhoto')
      .populate('teamBPlayers', 'playerId fullName jerseyNumber playingRole battingStyle bowlingStyle profilePhoto')
      .populate('result.winnerTeam', 'teamId name logo')
      .populate('result.playerOfTheMatch', 'playerId fullName playingRole profilePhoto')
      .lean();

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const [innings, deliveries] = await Promise.all([
      Innings.find({ match: match._id })
        .populate('battingTeam', 'teamId name logo')
        .populate('bowlingTeam', 'teamId name logo')
        .populate('striker', 'playerId fullName jerseyNumber playingRole battingStyle')
        .populate('nonStriker', 'playerId fullName jerseyNumber playingRole battingStyle')
        .populate('currentBowler', 'playerId fullName jerseyNumber playingRole bowlingStyle')
        .populate('lastCompletedOverBowler', 'playerId fullName')
        .populate('battingScorecard.player', 'playerId fullName jerseyNumber playingRole')
        .populate('battingScorecard.dismissedByBowler', 'playerId fullName')
        .populate('battingScorecard.fielder', 'playerId fullName')
        .populate('bowlingScorecard.player', 'playerId fullName jerseyNumber playingRole bowlingStyle')
        .sort({ inningsNumber: 1 })
        .lean(),
      BallDelivery.find({ match: match._id })
        .populate('striker', 'fullName playerId')
        .populate('nonStriker', 'fullName playerId')
        .populate('bowler', 'fullName playerId')
        .populate('dismissedPlayer', 'fullName playerId')
        .populate('fielder', 'fullName playerId')
        .sort({ inningsNumber: 1, sequence: 1 })
        .lean()
    ]);

    res.json({
      match,
      innings,
      deliveries
    });
  } catch (err) {
    next(err);
  }
};

exports.createMatch = async (req, res, next) => {
  try {
    const {
      matchName,
      matchDate,
      ground,
      teamA,
      teamB,
      oversFormat = '10',
      totalOvers,
      playersPerTeam = 11,
      tossWinner,
      tossDecision,
      teamAPlayers = [],
      teamBPlayers = [],
      matchType = 'Friendly',
      rules = {}
    } = req.body;

    if (!matchName || !matchDate || !ground || !teamA || !teamB || !tossWinner || !tossDecision) {
      return res.status(400).json({ message: 'Please fill in all required match fields.' });
    }

    if (String(teamA) === String(teamB)) {
      return res.status(400).json({ message: 'Team A and Team B cannot be the same team.' });
    }

    if (String(tossWinner) !== String(teamA) && String(tossWinner) !== String(teamB)) {
      return res.status(400).json({ message: 'Toss winner must be either Team A or Team B.' });
    }

    const [docTeamA, docTeamB] = await Promise.all([
      Team.findById(teamA),
      Team.findById(teamB)
    ]);
    if (!docTeamA || !docTeamB) {
      return res.status(404).json({ message: 'One or both selected teams were not found.' });
    }

    const parsedOvers = oversFormat === 'custom' ? Number(totalOvers) : Number(oversFormat);
    if (!parsedOvers || parsedOvers < 1 || parsedOvers > 50) {
      return res.status(400).json({ message: 'Total overs must be between 1 and 50.' });
    }

    const parsedPlayersCount = Number(playersPerTeam) || 11;
    const finalTeamAPlayers =
      teamAPlayers.length > 0
        ? teamAPlayers.slice(0, parsedPlayersCount)
        : (docTeamA.playingXI.length > 0 ? docTeamA.playingXI : docTeamA.players).slice(0, parsedPlayersCount);
    const finalTeamBPlayers =
      teamBPlayers.length > 0
        ? teamBPlayers.slice(0, parsedPlayersCount)
        : (docTeamB.playingXI.length > 0 ? docTeamB.playingXI : docTeamB.players).slice(0, parsedPlayersCount);

    if (finalTeamAPlayers.length < 2 || finalTeamBPlayers.length < 2) {
      return res.status(400).json({
        message: 'Both teams must have at least 2 selected playing players to create a match.'
      });
    }

    const matchId = await getNextSequenceId('match', 'MAT', 4);
    const match = await Match.create({
      matchId,
      matchName: matchName.trim(),
      matchDate: new Date(matchDate),
      ground: ground.trim(),
      teamA,
      teamB,
      oversFormat: String(oversFormat),
      totalOvers: parsedOvers,
      playersPerTeam: parsedPlayersCount,
      tossWinner,
      tossDecision,
      teamAPlayers: finalTeamAPlayers,
      teamBPlayers: finalTeamBPlayers,
      matchType,
      createdBy: req.user._id,
      rules: {
        ballsPerOver: Number(rules.ballsPerOver) || 6,
        wideRuns: rules.wideRuns !== undefined ? Number(rules.wideRuns) : 1,
        noBallRuns: rules.noBallRuns !== undefined ? Number(rules.noBallRuns) : 1,
        countWideAsBall: Boolean(rules.countWideAsBall),
        countNoBallAsBall: Boolean(rules.countNoBallAsBall),
        freeHitOnNoBall: rules.freeHitOnNoBall !== undefined ? Boolean(rules.freeHitOnNoBall) : true,
        allowLastManBatting: Boolean(rules.allowLastManBatting),
        maxOversPerBowler: Number(rules.maxOversPerBowler) || 0
      }
    });

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'MATCH_CREATED',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Created match ${match.matchName} (${match.matchId})`,
      details: `${docTeamA.name} vs ${docTeamB.name} | ${match.totalOvers} overs | ${match.ground}`
    });

    const populated = await Match.findById(match._id)
      .populate('teamA', 'teamId name logo')
      .populate('teamB', 'teamId name logo')
      .populate('tossWinner', 'teamId name');

    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
};

exports.updateMatch = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const beforeSnapshot = match.toObject();

    const {
      matchName,
      matchDate,
      ground,
      teamA,
      teamB,
      oversFormat,
      totalOvers,
      playersPerTeam,
      tossWinner,
      tossDecision,
      teamAPlayers,
      teamBPlayers,
      matchType,
      rules,
      playerOfTheMatch
    } = req.body;

    if (matchName !== undefined) match.matchName = matchName.trim();
    if (matchDate !== undefined) match.matchDate = new Date(matchDate);
    if (ground !== undefined) match.ground = ground.trim();
    if (matchType !== undefined) match.matchType = matchType;
    if (playerOfTheMatch !== undefined) {
      match.result.playerOfTheMatch = playerOfTheMatch || null;
    }

    if (match.status === 'Upcoming') {
      const nextTeamA = teamA || match.teamA;
      const nextTeamB = teamB || match.teamB;
      if (String(nextTeamA) === String(nextTeamB)) {
        return res.status(400).json({ message: 'Team A and Team B cannot be the same team.' });
      }
      match.teamA = nextTeamA;
      match.teamB = nextTeamB;

      const nextToss = tossWinner || match.tossWinner;
      if (String(nextToss) !== String(nextTeamA) && String(nextToss) !== String(nextTeamB)) {
        return res.status(400).json({ message: 'Toss winner must be Team A or Team B.' });
      }
      match.tossWinner = nextToss;
      if (tossDecision) match.tossDecision = tossDecision;

      if (oversFormat !== undefined) {
        match.oversFormat = String(oversFormat);
        match.totalOvers =
          oversFormat === 'custom' ? Number(totalOvers || match.totalOvers) : Number(oversFormat);
      } else if (totalOvers !== undefined) {
        match.totalOvers = Number(totalOvers);
      }

      if (playersPerTeam !== undefined) match.playersPerTeam = Number(playersPerTeam);
      if (teamAPlayers !== undefined) match.teamAPlayers = teamAPlayers;
      if (teamBPlayers !== undefined) match.teamBPlayers = teamBPlayers;
      if (rules !== undefined) {
        match.rules = { ...match.rules.toObject?.() || match.rules, ...rules };
      }
    }

    match.updatedBy = req.user._id;
    await match.save();

    const diff = computeFieldChanges(beforeSnapshot, match.toObject(), [
      'matchName',
      'matchDate',
      'ground',
      'matchType',
      'totalOvers',
      'playersPerTeam',
      'tossDecision'
    ]);

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'MATCH_UPDATED',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Updated match ${match.matchName} (${match.matchId})`,
      changes: diff.changes,
      details: diff.details || 'Updated match squads or rules'
    });

    const updated = await Match.findById(match._id)
      .populate('teamA', 'teamId name logo')
      .populate('teamB', 'teamId name logo')
      .populate('tossWinner', 'teamId name')
      .populate('result.winnerTeam', 'teamId name logo')
      .populate('result.playerOfTheMatch', 'playerId fullName');

    res.json(updated);
  } catch (err) {
    next(err);
  }
};

exports.startMatch = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    if (match.status === 'Completed') {
      return res.status(400).json({ message: 'Match is already completed.' });
    }

    const { firstBattingTeam, firstBowlingTeam } = resolveBattingAndBowlingTeams(match);

    let innings1 = await Innings.findOne({ match: match._id, inningsNumber: 1 });
    if (!innings1) {
      innings1 = await Innings.create({
        match: match._id,
        inningsNumber: 1,
        battingTeam: firstBattingTeam,
        bowlingTeam: firstBowlingTeam,
        status: 'InProgress',
        createdBy: req.user._id
      });
    } else if (innings1.status === 'NotStarted' || innings1.status === 'Paused') {
      innings1.status = 'InProgress';
      await innings1.save();
    }

    match.status = 'Live';
    if (!match.startedAt) match.startedAt = new Date();
    match.updatedBy = req.user._id;
    await match.save();

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'MATCH_STARTED',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Started match ${match.matchName} (${match.matchId})`
    });

    res.json({ matchId: match._id, status: match.status, innings1Id: innings1._id });
  } catch (err) {
    next(err);
  }
};

exports.deleteMatch = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id);
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    await Promise.all([
      BallDelivery.deleteMany({ match: match._id }),
      Innings.deleteMany({ match: match._id }),
      match.deleteOne()
    ]);

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'MATCH_DELETED',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Deleted match ${match.matchName} (${match.matchId})`
    });

    res.json({ message: 'Match and all associated ball-by-ball records deleted.' });
  } catch (err) {
    next(err);
  }
};
