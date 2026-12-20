const Player = require('../models/Player');
const Team = require('../models/Team');
const Match = require('../models/Match');
const Innings = require('../models/Innings');
const Settings = require('../models/Settings');
const User = require('../models/User');
const Session = require('../models/Session');
const ActivityLog = require('../models/ActivityLog');
const { computeAllStatistics } = require('../services/statsService');
const { isAdminRole } = require('../middleware/rbacMiddleware');

async function attachInningsSummary(matchesRaw) {
  const matchIds = matchesRaw.map((m) => m._id);
  const inningsList = matchIds.length
    ? await Innings.find({ match: { $in: matchIds } })
        .select('match inningsNumber battingTeam totalRuns totalWickets oversDisplay')
        .lean()
    : [];

  const innByMatch = new Map();
  for (const inn of inningsList) {
    const k = String(inn.match);
    if (!innByMatch.has(k)) innByMatch.set(k, []);
    innByMatch.get(k).push(inn);
  }

  return matchesRaw.map((m) => ({
    ...m,
    inningsSummary: (innByMatch.get(String(m._id)) || []).sort(
      (a, b) => a.inningsNumber - b.inningsNumber
    )
  }));
}

exports.getDashboard = async (req, res, next) => {
  try {
    const user = req.user;
    const role = user.role;
    const isAdmin = isAdminRole(role);

    const [
      totalPlayers,
      totalTeams,
      totalMatches,
      recentMatchesRaw,
      recentActivities,
      stats,
      settingsDoc
    ] = await Promise.all([
      Player.countDocuments(),
      Team.countDocuments(),
      Match.countDocuments(),
      Match.find()
        .populate('teamA', 'teamId name logo')
        .populate('teamB', 'teamId name logo')
        .populate('result.winnerTeam', 'teamId name')
        .sort({ matchDate: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      ActivityLog.find()
        .populate('actor', 'userId fullName role')
        .sort({ createdAt: -1 })
        .limit(12)
        .lean(),
      computeAllStatistics(null),
      Settings.findById('app-settings').lean()
    ]);

    const recentMatches = await attachInningsSummary(recentMatchesRaw);

    const payload = {
      role,
      counts: {
        totalPlayers,
        totalTeams,
        totalMatches,
        totalRuns: stats.totals.totalRuns,
        totalWickets: stats.totals.totalWickets
      },
      clubName: settingsDoc?.clubName || 'My Cricket Manager',
      recentMatches,
      topBatsmen: stats.leaderboards.topRunScorers.slice(0, 5),
      topBowlers: stats.leaderboards.topWicketTakers.slice(0, 5),
      recentActivities
    };

    if (isAdmin) {
      const [totalUsers, usersByRoleAgg, activeSessionsCount] = await Promise.all([
        User.countDocuments(),
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
        Session.countDocuments({ revokedAt: null, expiresAt: { $gt: new Date() } })
      ]);
      const usersByRole = {};
      for (const row of usersByRoleAgg) {
        usersByRole[row._id] = row.count;
      }
      payload.counts.totalUsers = totalUsers;
      payload.counts.activeSessions = activeSessionsCount;
      payload.usersByRole = usersByRole;
    }

    res.json(payload);
  } catch (err) {
    next(err);
  }
};

exports.getLeaderboardsAndStats = async (req, res, next) => {
  try {
    const stats = await computeAllStatistics(null);
    res.json({
      totals: stats.totals,
      players: stats.playerStatsList,
      leaderboards: {
        topRunScorers: stats.leaderboards.topRunScorers.slice(0, 10),
        topWicketTakers: stats.leaderboards.topWicketTakers.slice(0, 10),
        highestIndividualScores: stats.leaderboards.highestIndividualScores.slice(0, 10),
        bestBattingStrikeRates: stats.leaderboards.bestBattingStrikeRates.slice(0, 10),
        bestBowlingEconomy: stats.leaderboards.bestBowlingEconomy.slice(0, 10),
        mostFours: stats.leaderboards.mostFours.slice(0, 10),
        mostSixes: stats.leaderboards.mostSixes.slice(0, 10)
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.getSettings = async (req, res, next) => {
  try {
    let settings = await Settings.findById('app-settings').lean();
    if (!settings) {
      settings = await Settings.create({ _id: 'app-settings' });
      settings = settings.toObject();
    }
    delete settings.ownerPinHash;
    res.json(settings);
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const safeBody = { ...req.body };
    delete safeBody.ownerPinHash;
    delete safeBody._id;

    const updated = await Settings.findByIdAndUpdate(
      'app-settings',
      { $set: safeBody },
      { new: true, upsert: true }
    ).lean();
    delete updated.ownerPinHash;
    res.json(updated);
  } catch (err) {
    next(err);
  }
};
