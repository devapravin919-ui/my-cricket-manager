require('dotenv').config();
const connectDB = require('./config/db');
const Player = require('./models/Player');
const Team = require('./models/Team');
const Match = require('./models/Match');
const Innings = require('./models/Innings');
const BallDelivery = require('./models/BallDelivery');
const { Counter, getNextSequenceId } = require('./models/Counter');
const { computeDelivery, rebuildInningsFromDeliveries, buildCommentary, evaluateMatchResult } = require('./services/scoringEngine');

const SAMPLE_PLAYERS = [
  { fullName: 'Aarav Sharma', age: 24, mobileNumber: '9876543210', area: 'Green Park', playingRole: 'Batsman', battingStyle: 'Right-hand', bowlingStyle: 'None', jerseyNumber: 18, notes: 'Consistent top-order anchor' },
  { fullName: 'Rohan Verma', age: 26, mobileNumber: '9876543211', area: 'Green Park', playingRole: 'All-rounder', battingStyle: 'Left-hand', bowlingStyle: 'Spin', jerseyNumber: 7, notes: 'Big hitter in death overs' },
  { fullName: 'Kabir Patel', age: 23, mobileNumber: '9876543212', area: 'Sector 14', playingRole: 'Wicketkeeper', battingStyle: 'Right-hand', bowlingStyle: 'None', jerseyNumber: 1, notes: 'Sharp behind the stumps' },
  { fullName: 'Vikram Singh', age: 27, mobileNumber: '9876543213', area: 'Model Town', playingRole: 'Bowler', battingStyle: 'Right-hand', bowlingStyle: 'Fast', jerseyNumber: 93, notes: 'Opening pace spearhead' },
  { fullName: 'Arjun Nair', age: 22, mobileNumber: '9876543214', area: 'Civil Lines', playingRole: 'All-rounder', battingStyle: 'Right-hand', bowlingStyle: 'Medium', jerseyNumber: 33, notes: 'Economical middle-overs bowler' },
  { fullName: 'Devansh Joshi', age: 25, mobileNumber: '9876543215', area: 'Green Park', playingRole: 'Bowler', battingStyle: 'Left-hand', bowlingStyle: 'Spin', jerseyNumber: 21, notes: 'Left-arm orthodox spinner' },
  { fullName: 'Siddharth Rao', age: 28, mobileNumber: '9876543216', area: 'Lake View', playingRole: 'Batsman', battingStyle: 'Right-hand', bowlingStyle: 'None', jerseyNumber: 45, notes: 'Explosive opener' },
  { fullName: 'Ishaan Malhotra', age: 21, mobileNumber: '9876543217', area: 'Lake View', playingRole: 'Wicketkeeper', battingStyle: 'Left-hand', bowlingStyle: 'None', jerseyNumber: 17, notes: 'Left-handed keeper-batsman' },
  { fullName: 'Pranav Kulkarni', age: 26, mobileNumber: '9876543218', area: 'MG Road', playingRole: 'All-rounder', battingStyle: 'Right-hand', bowlingStyle: 'Fast', jerseyNumber: 24, notes: 'Yorker specialist' },
  { fullName: 'Nikhil Deshmukh', age: 24, mobileNumber: '9876543219', area: 'MG Road', playingRole: 'Bowler', battingStyle: 'Right-hand', bowlingStyle: 'Medium', jerseyNumber: 11, notes: 'Swing bowler' },
  { fullName: 'Yashwant Reddy', age: 29, mobileNumber: '9876543220', area: 'Sector 14', playingRole: 'Batsman', battingStyle: 'Left-hand', bowlingStyle: 'Spin', jerseyNumber: 99, notes: 'Experienced finisher' },
  { fullName: 'Harsh Vardhan', age: 23, mobileNumber: '9876543221', area: 'Civil Lines', playingRole: 'Bowler', battingStyle: 'Right-hand', bowlingStyle: 'Fast', jerseyNumber: 15, notes: 'High pace' }
];

async function recordSampleOver(match, innings, deliveriesSpec, playerNameMap) {
  let legalBalls = innings.legalBalls;
  let freeHitNext = innings.freeHitNext;
  let seq = (await BallDelivery.countDocuments({ innings: innings._id })) + 1;
  let striker = innings.striker;
  let nonStriker = innings.nonStriker;
  const bowler = innings.currentBowler;

  for (const spec of deliveriesSpec) {
    const calc = computeDelivery(
      { ...spec, striker, nonStriker, bowler },
      { legalBalls, freeHitNext },
      match.rules
    );
    const data = {
      match: match._id,
      innings: innings._id,
      inningsNumber: innings.inningsNumber,
      sequence: seq++,
      overNumber: calc.overNumber,
      ballInOver: calc.ballInOver,
      ballLabel: calc.ballLabel,
      isLegalBall: calc.isLegalBall,
      striker,
      nonStriker,
      bowler,
      runsOffBat: calc.runsOffBat,
      extraType: calc.extraType,
      extraRuns: calc.extraRuns,
      totalRunsOnBall: calc.totalRunsOnBall,
      bowlerRunsConceded: calc.bowlerRunsConceded,
      batsmanBallsIncrement: calc.batsmanBallsIncrement,
      isBoundaryFour: calc.isBoundaryFour,
      isBoundarySix: calc.isBoundarySix,
      isFreeHit: calc.isFreeHit,
      isWicket: calc.isWicket,
      dismissalType: calc.dismissalType,
      dismissedPlayer: calc.dismissedPlayer,
      fielder: calc.fielder,
      bowlerCreditedWicket: calc.bowlerCreditedWicket,
      crossedBeforeWicket: calc.crossedBeforeWicket
    };
    data.commentary = buildCommentary(data, calc.ballLabel, playerNameMap);
    await BallDelivery.create(data);

    legalBalls = calc.legalBallsAfter;
    freeHitNext = calc.nextFreeHit;
    striker = calc.nextStriker || spec.replacementBatsman || striker;
    nonStriker = calc.nextNonStriker || spec.replacementBatsman || nonStriker;
  }
  innings.striker = striker;
  innings.nonStriker = nonStriker;
  innings.legalBalls = legalBalls;
  innings.freeHitNext = freeHitNext;
}

async function seedSampleData({ force = false } = {}) {
  const existingCount = await Player.countDocuments();
  if (existingCount > 0 && !force) {
    return { seeded: false, message: 'Database already contains data. Pass force=true to reset and seed.' };
  }

  if (force) {
    await Promise.all([
      BallDelivery.deleteMany({}),
      Innings.deleteMany({}),
      Match.deleteMany({}),
      Team.deleteMany({}),
      Player.deleteMany({}),
      Counter.deleteMany({ _id: { $in: ['player', 'team', 'match'] } })
    ]);
  }

  const createdPlayers = [];
  for (const p of SAMPLE_PLAYERS) {
    const playerId = await getNextSequenceId('player', 'PLY', 4);
    createdPlayers.push(await Player.create({ playerId, ...p }));
  }

  const team1Players = createdPlayers.slice(0, 6);
  const team2Players = createdPlayers.slice(6, 12);

  const teamA = await Team.create({
    teamId: await getNextSequenceId('team', 'TEAM', 4),
    name: 'Green Park Strikers',
    location: 'Green Park',
    players: team1Players.map((p) => p._id),
    captain: team1Players[0]._id,
    wicketkeeper: team1Players[2]._id,
    playingXI: team1Players.map((p) => p._id)
  });

  const teamB = await Team.create({
    teamId: await getNextSequenceId('team', 'TEAM', 4),
    name: 'Lake View Royals',
    location: 'Lake View',
    players: team2Players.map((p) => p._id),
    captain: team2Players[0]._id,
    wicketkeeper: team2Players[1]._id,
    playingXI: team2Players.map((p) => p._id)
  });

  // Create a completed 5-over sample match with real ball-by-ball records
  const match1 = await Match.create({
    matchId: await getNextSequenceId('match', 'MAT', 4),
    matchName: 'Sunday Morning Cup - Match 1',
    matchDate: new Date(Date.now() - 86400000 * 2),
    ground: 'Central Community Turf',
    teamA: teamA._id,
    teamB: teamB._id,
    oversFormat: '5',
    totalOvers: 5,
    playersPerTeam: 6,
    tossWinner: teamA._id,
    tossDecision: 'Bat',
    teamAPlayers: team1Players.map((p) => p._id),
    teamBPlayers: team2Players.map((p) => p._id),
    matchType: 'Tournament',
    status: 'Live',
    startedAt: new Date(Date.now() - 86400000 * 2)
  });

  const playerNameMap = new Map(createdPlayers.map((p) => [String(p._id), p.fullName]));

  // Innings 1: Green Park Strikers batting
  const inn1 = await Innings.create({
    match: match1._id,
    inningsNumber: 1,
    battingTeam: teamA._id,
    bowlingTeam: teamB._id,
    striker: team1Players[0]._id,
    nonStriker: team1Players[1]._id,
    currentBowler: team2Players[2]._id,
    status: 'InProgress'
  });

  await recordSampleOver(
    match1,
    inn1,
    [
      { runsOffBat: 4 },
      { runsOffBat: 1 },
      { runsOffBat: 6 },
      { extraType: 'Wide', additionalRuns: 0 },
      { runsOffBat: 2 },
      { runsOffBat: 0, isWicket: true, dismissalType: 'Caught', fielder: team2Players[1]._id, replacementBatsman: team1Players[2]._id },
      { runsOffBat: 1 }
    ],
    playerNameMap
  );

  inn1.currentBowler = team2Players[3]._id;
  await recordSampleOver(
    match1,
    inn1,
    [
      { runsOffBat: 0 },
      { runsOffBat: 4 },
      { extraType: 'NoBall', runsOffBat: 4 },
      { runsOffBat: 6 },
      { runsOffBat: 1 },
      { runsOffBat: 2 },
      { runsOffBat: 0 }
    ],
    playerNameMap
  );

  const inn1Deliveries = await BallDelivery.find({ innings: inn1._id }).sort({ sequence: 1 }).lean();
  const rebuilt1 = rebuildInningsFromDeliveries(match1, inn1, inn1Deliveries, playerNameMap);
  Object.assign(inn1, {
    totalRuns: rebuilt1.totalRuns,
    totalWickets: rebuilt1.totalWickets,
    legalBalls: rebuilt1.legalBalls,
    oversDisplay: rebuilt1.oversDisplay,
    extras: rebuilt1.extras,
    battingScorecard: rebuilt1.battingScorecard,
    bowlingScorecard: rebuilt1.bowlingScorecard,
    status: 'Completed',
    completionReason: 'ManualEnd'
  });
  await inn1.save();

  match1.targetScore = inn1.totalRuns + 1;
  match1.currentInningsNumber = 2;

  // Innings 2: Lake View Royals chasing
  const inn2 = await Innings.create({
    match: match1._id,
    inningsNumber: 2,
    battingTeam: teamB._id,
    bowlingTeam: teamA._id,
    striker: team2Players[0]._id,
    nonStriker: team2Players[1]._id,
    currentBowler: team1Players[3]._id,
    status: 'InProgress'
  });

  await recordSampleOver(
    match1,
    inn2,
    [
      { runsOffBat: 1 },
      { runsOffBat: 4 },
      { runsOffBat: 0, isWicket: true, dismissalType: 'Bowled', replacementBatsman: team2Players[4]._id },
      { extraType: 'LegBye', extraRuns: 1 },
      { runsOffBat: 6 },
      { runsOffBat: 2 }
    ],
    playerNameMap
  );

  inn2.currentBowler = team1Players[5]._id;
  await recordSampleOver(
    match1,
    inn2,
    [
      { runsOffBat: 0 },
      { runsOffBat: 1 },
      { runsOffBat: 0, isWicket: true, dismissalType: 'LBW', replacementBatsman: team2Players[2]._id },
      { runsOffBat: 4 },
      { runsOffBat: 1 },
      { runsOffBat: 2 }
    ],
    playerNameMap
  );

  const inn2Deliveries = await BallDelivery.find({ innings: inn2._id }).sort({ sequence: 1 }).lean();
  const rebuilt2 = rebuildInningsFromDeliveries(match1, inn2, inn2Deliveries, playerNameMap);
  Object.assign(inn2, {
    totalRuns: rebuilt2.totalRuns,
    totalWickets: rebuilt2.totalWickets,
    legalBalls: rebuilt2.legalBalls,
    oversDisplay: rebuilt2.oversDisplay,
    extras: rebuilt2.extras,
    battingScorecard: rebuilt2.battingScorecard,
    bowlingScorecard: rebuilt2.bowlingScorecard,
    status: 'Completed',
    completionReason: 'ManualEnd'
  });
  await inn2.save();

  const outcome = evaluateMatchResult(match1, inn1, inn2);
  match1.status = 'Completed';
  match1.completedAt = new Date(Date.now() - 86400000 * 2);
  match1.result = {
    winnerTeam: outcome.winnerTeam,
    isTie: outcome.isTie,
    isDraw: false,
    marginText: outcome.wicketsRemaining !== null
      ? `${teamB.name} won by ${outcome.wicketsRemaining} wickets`
      : `${teamA.name} won by ${inn1.totalRuns - inn2.totalRuns} runs`,
    playerOfTheMatch: team1Players[0]._id
  };
  await match1.save();

  // Create an upcoming friendly match ready for live scoring
  await Match.create({
    matchId: await getNextSequenceId('match', 'MAT', 4),
    matchName: 'Evening Floodlight Friendly',
    matchDate: new Date(),
    ground: 'Green Park Ground',
    teamA: teamA._id,
    teamB: teamB._id,
    oversFormat: '6',
    totalOvers: 6,
    playersPerTeam: 6,
    tossWinner: teamB._id,
    tossDecision: 'Bowl',
    teamAPlayers: team1Players.map((p) => p._id),
    teamBPlayers: team2Players.map((p) => p._id),
    matchType: 'Friendly',
    status: 'Upcoming'
  });

  return {
    seeded: true,
    message: `Seeded ${createdPlayers.length} players, 2 teams, 1 completed match, and 1 upcoming match.`
  };
}

if (require.main === module) {
  (async () => {
    await connectDB();
    const res = await seedSampleData({ force: true });
    console.log(res.message);
    process.exit(0);
  })();
}

module.exports = { seedSampleData };
