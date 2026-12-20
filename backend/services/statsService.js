const Match = require('../models/Match');
const Innings = require('../models/Innings');
const Player = require('../models/Player');
const Team = require('../models/Team');

function formatOversFromBalls(legalBalls, ballsPerOver = 6) {
  const completedOvers = Math.floor(legalBalls / ballsPerOver);
  const remBalls = legalBalls % ballsPerOver;
  return `${completedOvers}.${remBalls}`;
}

/**
 * Compute comprehensive batting, bowling, and match performance stats
 * across all completed matches.
 */
async function computeAllStatistics(ownerUserId = null) {
  const ownerFilter = ownerUserId ? { createdBy: ownerUserId } : {};

  const [players, teams, completedMatches] = await Promise.all([
    Player.find(ownerFilter).lean(),
    Team.find(ownerFilter).lean(),
    Match.find({ ...ownerFilter, status: 'Completed' })
      .populate('teamA', 'name teamId logo')
      .populate('teamB', 'name teamId logo')
      .populate('result.winnerTeam', 'name teamId')
      .sort({ matchDate: -1 })
      .lean()
  ]);

  const matchIds = completedMatches.map((m) => m._id);
  const inningsList = matchIds.length
    ? await Innings.find({ match: { $in: matchIds } }).lean()
    : [];

  const matchMap = new Map(completedMatches.map((m) => [String(m._id), m]));

  // Initialize player stats map
  const playerStatsMap = new Map();
  for (const p of players) {
    playerStatsMap.set(String(p._id), {
      player: p,
      batting: {
        matchesSet: new Set(),
        totalMatches: 0,
        totalInnings: 0,
        totalRuns: 0,
        totalBallsFaced: 0,
        highestScore: 0,
        highestScoreNotOut: false,
        dismissals: 0,
        notOuts: 0,
        battingAverage: 0,
        strikeRate: 0,
        totalFours: 0,
        totalSixes: 0,
        halfCenturies: 0,
        centuries: 0
      },
      bowling: {
        matchesSet: new Set(),
        totalMatches: 0,
        totalLegalBalls: 0,
        oversSum: 0, // fractional overs in base-ballsPerOver converted to true overs (balls/bpo)
        totalOvers: '0.0',
        totalWickets: 0,
        totalRunsConceded: 0,
        totalMaidens: 0,
        totalWides: 0,
        totalNoBalls: 0,
        bestBowlingWickets: 0,
        bestBowlingRuns: 0,
        bestBowlingFigures: '-',
        bowlingAverage: 0,
        economyRate: 0
      },
      performances: [],
      manOfTheMatchCount: 0
    });
  }

  for (const m of completedMatches) {
    const potmId = m.result?.playerOfTheMatch ? String(m.result.playerOfTheMatch) : null;
    if (potmId && playerStatsMap.has(potmId)) {
      playerStatsMap.get(potmId).manOfTheMatchCount += 1;
    }
    const allParticipants = [
      ...(m.teamAPlayers || []).map(String),
      ...(m.teamBPlayers || []).map(String)
    ];
    for (const pid of allParticipants) {
      if (playerStatsMap.has(pid)) {
        playerStatsMap.get(pid).batting.matchesSet.add(String(m._id));
        playerStatsMap.get(pid).bowling.matchesSet.add(String(m._id));
      }
    }
  }

  // Track per-match performance per player
  const perfByMatchAndPlayer = new Map();
  const getPerfRecord = (matchId, playerId) => {
    const key = `${matchId}:${playerId}`;
    if (!perfByMatchAndPlayer.has(key)) {
      const m = matchMap.get(String(matchId));
      perfByMatchAndPlayer.set(key, {
        matchId: m?._id,
        matchCode: m?.matchId,
        matchName: m?.matchName,
        matchDate: m?.matchDate,
        ground: m?.ground,
        teamA: m?.teamA?.name,
        teamB: m?.teamB?.name,
        marginText: m?.result?.marginText || '',
        batting: null,
        bowling: null
      });
    }
    return perfByMatchAndPlayer.get(key);
  };

  for (const inn of inningsList) {
    const match = matchMap.get(String(inn.match));
    if (!match) continue;
    const bpo = match.rules?.ballsPerOver || 6;

    // Batting scorecard entries
    for (const bat of inn.battingScorecard || []) {
      const pid = String(bat.player);
      const entry = playerStatsMap.get(pid);
      if (!entry) continue;

      entry.batting.matchesSet.add(String(match._id));
      const didBat = bat.ballsFaced > 0 || bat.runs > 0 || bat.isOut;
      if (!didBat) continue;

      entry.batting.totalInnings += 1;
      entry.batting.totalRuns += bat.runs || 0;
      entry.batting.totalBallsFaced += bat.ballsFaced || 0;
      entry.batting.totalFours += bat.fours || 0;
      entry.batting.totalSixes += bat.sixes || 0;

      if (bat.isOut) {
        entry.batting.dismissals += 1;
      } else {
        entry.batting.notOuts += 1;
      }

      if (
        (bat.runs || 0) > entry.batting.highestScore ||
        ((bat.runs || 0) === entry.batting.highestScore && !bat.isOut && entry.batting.highestScore > 0)
      ) {
        entry.batting.highestScore = bat.runs || 0;
        entry.batting.highestScoreNotOut = !bat.isOut;
      }

      if ((bat.runs || 0) >= 100) {
        entry.batting.centuries += 1;
      } else if ((bat.runs || 0) >= 50) {
        entry.batting.halfCenturies += 1;
      }

      const perf = getPerfRecord(match._id, pid);
      perf.batting = {
        runs: bat.runs || 0,
        ballsFaced: bat.ballsFaced || 0,
        fours: bat.fours || 0,
        sixes: bat.sixes || 0,
        strikeRate: bat.strikeRate || 0,
        isOut: Boolean(bat.isOut),
        dismissalText: bat.dismissalText || 'not out'
      };
    }

    // Bowling scorecard entries
    for (const bowl of inn.bowlingScorecard || []) {
      const pid = String(bowl.player);
      const entry = playerStatsMap.get(pid);
      if (!entry) continue;

      entry.bowling.matchesSet.add(String(match._id));
      const didBowl = (bowl.legalBalls || 0) > 0 || (bowl.wides || 0) > 0 || (bowl.noBalls || 0) > 0;
      if (!didBowl) continue;

      entry.bowling.totalLegalBalls += bowl.legalBalls || 0;
      entry.bowling.oversSum += (bowl.legalBalls || 0) / bpo;
      entry.bowling.totalWickets += bowl.wickets || 0;
      entry.bowling.totalRunsConceded += bowl.runsConceded || 0;
      entry.bowling.totalMaidens += bowl.maidens || 0;
      entry.bowling.totalWides += bowl.wides || 0;
      entry.bowling.totalNoBalls += bowl.noBalls || 0;

      const w = bowl.wickets || 0;
      const rc = bowl.runsConceded || 0;
      if (
        entry.bowling.bestBowlingFigures === '-' ||
        w > entry.bowling.bestBowlingWickets ||
        (w === entry.bowling.bestBowlingWickets && rc < entry.bowling.bestBowlingRuns)
      ) {
        entry.bowling.bestBowlingWickets = w;
        entry.bowling.bestBowlingRuns = rc;
        entry.bowling.bestBowlingFigures = `${w}/${rc}`;
      }

      const perf = getPerfRecord(match._id, pid);
      perf.bowling = {
        overs: bowl.overs || formatOversFromBalls(bowl.legalBalls || 0, bpo),
        maidens: bowl.maidens || 0,
        runsConceded: rc,
        wickets: w,
        economy: bowl.economy || 0
      };
    }
  }

  // Attach performances to players and finalize derived averages/rates
  for (const [, perf] of perfByMatchAndPlayer) {
    // find player id from key
  }
  for (const [key, perf] of perfByMatchAndPlayer.entries()) {
    const [, pid] = key.split(':');
    if (playerStatsMap.has(pid)) {
      playerStatsMap.get(pid).performances.push(perf);
    }
  }

  const playerStatsList = [];
  for (const entry of playerStatsMap.values()) {
    const b = entry.batting;
    b.totalMatches = b.matchesSet.size;
    b.battingAverage =
      b.dismissals > 0
        ? Number((b.totalRuns / b.dismissals).toFixed(2))
        : b.totalRuns > 0
          ? Number(b.totalRuns.toFixed(2))
          : 0;
    b.strikeRate =
      b.totalBallsFaced > 0
        ? Number(((b.totalRuns / b.totalBallsFaced) * 100).toFixed(2))
        : 0;
    b.highestScoreDisplay =
      b.totalInnings > 0 ? `${b.highestScore}${b.highestScoreNotOut ? '*' : ''}` : '0';
    delete b.matchesSet;

    const bw = entry.bowling;
    bw.totalMatches = bw.matchesSet.size;
    bw.totalOvers = formatOversFromBalls(bw.totalLegalBalls, 6);
    bw.bowlingAverage =
      bw.totalWickets > 0
        ? Number((bw.totalRunsConceded / bw.totalWickets).toFixed(2))
        : 0;
    bw.economyRate =
      bw.oversSum > 0
        ? Number((bw.totalRunsConceded / bw.oversSum).toFixed(2))
        : 0;
    delete bw.matchesSet;

    entry.performances.sort((a, z) => new Date(z.matchDate) - new Date(a.matchDate));
    playerStatsList.push(entry);
  }

  // Compute Team Stats
  const teamStatsMap = new Map();
  for (const t of teams) {
    teamStatsMap.set(String(t._id), {
      teamId: t._id,
      teamCode: t.teamId,
      name: t.name,
      matchesPlayed: 0,
      wins: 0,
      losses: 0,
      ties: 0,
      draws: 0,
      winRate: 0,
      totalRunsScored: 0,
      totalWicketsTaken: 0
    });
  }

  for (const m of completedMatches) {
    const idA = String(m.teamA?._id || m.teamA);
    const idB = String(m.teamB?._id || m.teamB);
    const statA = teamStatsMap.get(idA);
    const statB = teamStatsMap.get(idB);
    if (statA) statA.matchesPlayed += 1;
    if (statB) statB.matchesPlayed += 1;

    if (m.result?.isTie) {
      if (statA) statA.ties += 1;
      if (statB) statB.ties += 1;
    } else if (m.result?.isDraw) {
      if (statA) statA.draws += 1;
      if (statB) statB.draws += 1;
    } else if (m.result?.winnerTeam) {
      const winnerId = String(m.result.winnerTeam._id || m.result.winnerTeam);
      if (winnerId === idA) {
        if (statA) statA.wins += 1;
        if (statB) statB.losses += 1;
      } else if (winnerId === idB) {
        if (statB) statB.wins += 1;
        if (statA) statA.losses += 1;
      }
    }
  }

  for (const inn of inningsList) {
    const batId = String(inn.battingTeam);
    const bowlId = String(inn.bowlingTeam);
    if (teamStatsMap.has(batId)) {
      teamStatsMap.get(batId).totalRunsScored += inn.totalRuns || 0;
    }
    if (teamStatsMap.has(bowlId)) {
      teamStatsMap.get(bowlId).totalWicketsTaken += inn.totalWickets || 0;
    }
  }

  for (const ts of teamStatsMap.values()) {
    ts.winRate =
      ts.matchesPlayed > 0 ? Number(((ts.wins / ts.matchesPlayed) * 100).toFixed(1)) : 0;
  }

  // Totals across all completed matches
  const totalRunsAcrossMatches = inningsList.reduce((acc, i) => acc + (i.totalRuns || 0), 0);
  const totalWicketsAcrossMatches = inningsList.reduce((acc, i) => acc + (i.totalWickets || 0), 0);

  // Leaderboards
  const topRunScorers = [...playerStatsList]
    .filter((p) => p.batting.totalRuns > 0 || p.batting.totalInnings > 0)
    .sort((a, b) => b.batting.totalRuns - a.batting.totalRuns || b.batting.strikeRate - a.batting.strikeRate);

  const topWicketTakers = [...playerStatsList]
    .filter((p) => p.bowling.totalWickets > 0 || p.bowling.totalLegalBalls > 0)
    .sort((a, b) => b.bowling.totalWickets - a.bowling.totalWickets || a.bowling.economyRate - b.bowling.economyRate);

  const highestIndividualScores = [...playerStatsList]
    .filter((p) => p.batting.totalInnings > 0)
    .sort((a, b) => b.batting.highestScore - a.batting.highestScore || (b.batting.highestScoreNotOut ? 1 : 0) - (a.batting.highestScoreNotOut ? 1 : 0));

  const bestBattingStrikeRates = [...playerStatsList]
    .filter((p) => p.batting.totalBallsFaced >= 10)
    .sort((a, b) => b.batting.strikeRate - a.batting.strikeRate);

  const bestBowlingEconomy = [...playerStatsList]
    .filter((p) => p.bowling.totalLegalBalls >= 6)
    .sort((a, b) => a.bowling.economyRate - b.bowling.economyRate || b.bowling.totalWickets - a.bowling.totalWickets);

  const mostFours = [...playerStatsList]
    .filter((p) => p.batting.totalFours > 0)
    .sort((a, b) => b.batting.totalFours - a.batting.totalFours);

  const mostSixes = [...playerStatsList]
    .filter((p) => p.batting.totalSixes > 0)
    .sort((a, b) => b.batting.totalSixes - a.batting.totalSixes);

  return {
    playerStatsMap,
    playerStatsList,
    teamStatsMap,
    totals: {
      totalRuns: totalRunsAcrossMatches,
      totalWickets: totalWicketsAcrossMatches,
      completedMatchesCount: completedMatches.length
    },
    leaderboards: {
      topRunScorers,
      topWicketTakers,
      highestIndividualScores,
      bestBattingStrikeRates: bestBattingStrikeRates.length ? bestBattingStrikeRates : topRunScorers,
      bestBowlingEconomy: bestBowlingEconomy.length ? bestBowlingEconomy : topWicketTakers,
      mostFours,
      mostSixes
    }
  };
}

module.exports = {
  computeAllStatistics,
  formatOversFromBalls
};
