const assert = require('assert');
const {
  computeDelivery,
  rebuildInningsFromDeliveries,
  evaluateMatchResult
} = require('../services/scoringEngine');

console.log('Running scoringEngine unit tests...');

const rules = {
  ballsPerOver: 6,
  wideRuns: 1,
  noBallRuns: 1,
  countWideAsBall: false,
  countNoBallAsBall: false,
  freeHitOnNoBall: true,
  allowLastManBatting: false
};

// 1. Legal ball with odd runs rotates strike
const d1 = computeDelivery(
  { striker: 'p1', nonStriker: 'p2', bowler: 'b1', runsOffBat: 1, extraType: 'None' },
  { legalBalls: 0, freeHitNext: false },
  rules
);
assert.strictEqual(d1.isLegalBall, true);
assert.strictEqual(d1.totalRunsOnBall, 1);
assert.strictEqual(d1.nextStriker, 'p2');
assert.strictEqual(d1.nextNonStriker, 'p1');
assert.strictEqual(d1.ballLabel, '0.1');

// 2. Wide does NOT count as legal ball or batsman ball faced
const d2 = computeDelivery(
  { striker: 'p2', nonStriker: 'p1', bowler: 'b1', extraType: 'Wide', additionalRuns: 0 },
  { legalBalls: 1, freeHitNext: false },
  rules
);
assert.strictEqual(d2.isLegalBall, false);
assert.strictEqual(d2.batsmanBallsIncrement, 0);
assert.strictEqual(d2.extraRuns, 1);
assert.strictEqual(d2.bowlerRunsConceded, 1);
assert.strictEqual(d2.legalBallsAfter, 1);

// 3. No-ball with boundary 4 activates Free Hit & credits batsman + bowler
const d3 = computeDelivery(
  { striker: 'p2', nonStriker: 'p1', bowler: 'b1', extraType: 'NoBall', runsOffBat: 4 },
  { legalBalls: 1, freeHitNext: false },
  rules
);
assert.strictEqual(d3.isLegalBall, false);
assert.strictEqual(d3.batsmanBallsIncrement, 1);
assert.strictEqual(d3.totalRunsOnBall, 5);
assert.strictEqual(d3.bowlerRunsConceded, 5);
assert.strictEqual(d3.isBoundaryFour, true);
assert.strictEqual(d3.nextFreeHit, true);

// 4. Bowled on Free Hit throws error
assert.throws(() => {
  computeDelivery(
    { striker: 'p2', nonStriker: 'p1', bowler: 'b1', extraType: 'None', isWicket: true, dismissalType: 'Bowled' },
    { legalBalls: 1, freeHitNext: true },
    rules
  );
}, /Free Hit/);

// 5. Bye does NOT charge bowler runs conceded
const d4 = computeDelivery(
  { striker: 'p2', nonStriker: 'p1', bowler: 'b1', extraType: 'Bye', extraRuns: 2 },
  { legalBalls: 1, freeHitNext: true },
  rules
);
assert.strictEqual(d4.isLegalBall, true);
assert.strictEqual(d4.bowlerRunsConceded, 0);
assert.strictEqual(d4.totalRunsOnBall, 2);
assert.strictEqual(d4.nextFreeHit, false);

// 6. End-of-over strike rotation after 6th legal ball + maiden calculation
const mockMatch = {
  totalOvers: 5,
  playersPerTeam: 6,
  targetScore: null,
  rules
};
const mockInnings = {
  inningsNumber: 1,
  striker: 'p1',
  nonStriker: 'p2',
  currentBowler: 'b1'
};
const nameMap = new Map([
  ['p1', 'Batter One'],
  ['p2', 'Batter Two'],
  ['b1', 'Bowler One']
]);
const sixDots = Array.from({ length: 6 }, (_, i) => ({
  overNumber: 0,
  ballInOver: i + 1,
  isLegalBall: true,
  striker: 'p1',
  nonStriker: 'p2',
  bowler: 'b1',
  runsOffBat: 0,
  extraType: 'None',
  extraRuns: 0,
  totalRunsOnBall: 0,
  bowlerRunsConceded: 0,
  batsmanBallsIncrement: 1,
  isBoundaryFour: false,
  isBoundarySix: false,
  isWicket: false,
  dismissalType: 'None',
  bowlerCreditedWicket: false
}));
const rebuilt = rebuildInningsFromDeliveries(mockMatch, mockInnings, sixDots, nameMap);
assert.strictEqual(rebuilt.oversDisplay, '1.0');
assert.strictEqual(rebuilt.bowlingScorecard[0].maidens, 1);
assert.strictEqual(rebuilt.bowlingScorecard[0].economy, 0);

// 7. Match result calculation
const resWin2 = evaluateMatchResult(mockMatch, { totalRuns: 80, battingTeam: 't1' }, { totalRuns: 81, totalWickets: 2, battingTeam: 't2' });
assert.strictEqual(resWin2.winnerTeam, 't2');
assert.strictEqual(resWin2.wicketsRemaining, 3); // 5 max wickets - 2 down = 3 wickets

const resTie = evaluateMatchResult(mockMatch, { totalRuns: 80, battingTeam: 't1' }, { totalRuns: 80, totalWickets: 4, battingTeam: 't2' });
assert.strictEqual(resTie.isTie, true);

console.log('All scoringEngine unit tests passed!');
