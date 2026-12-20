const BOWLER_CREDITED_DISMISSALS = new Set([
  'Bowled',
  'Caught',
  'LBW',
  'Stumped',
  'Hit wicket'
]);

const FREE_HIT_ILLEGAL_DISMISSALS = new Set([
  'Bowled',
  'Caught',
  'LBW',
  'Stumped',
  'Hit wicket'
]);

function formatOvers(legalBalls, ballsPerOver = 6) {
  const overs = Math.floor(legalBalls / ballsPerOver);
  const balls = legalBalls % ballsPerOver;
  return `${overs}.${balls}`;
}

function buildDismissalText(delivery, playerNameMap) {
  if (!delivery.isWicket || delivery.dismissalType === 'None') return 'not out';
  const bowlerName = playerNameMap.get(String(delivery.bowler)) || 'Bowler';
  const fielderName = delivery.fielder ? playerNameMap.get(String(delivery.fielder)) || 'Fielder' : '';

  switch (delivery.dismissalType) {
    case 'Bowled':
      return `b ${bowlerName}`;
    case 'Caught':
      if (fielderName && String(delivery.fielder) === String(delivery.bowler)) {
        return `c & b ${bowlerName}`;
      }
      return fielderName ? `c ${fielderName} b ${bowlerName}` : `c ? b ${bowlerName}`;
    case 'LBW':
      return `lbw b ${bowlerName}`;
    case 'Stumped':
      return fielderName ? `st ${fielderName} b ${bowlerName}` : `st b ${bowlerName}`;
    case 'Hit wicket':
      return `hit wicket b ${bowlerName}`;
    case 'Run out':
      return fielderName ? `run out (${fielderName})` : 'run out';
    default:
      return delivery.dismissalType || 'out';
  }
}

function buildCommentary(delivery, overLabel, playerNameMap) {
  const bowlerName = playerNameMap.get(String(delivery.bowler)) || 'Bowler';
  const strikerName = playerNameMap.get(String(delivery.striker)) || 'Batsman';
  const dismissedName = delivery.dismissedPlayer
    ? playerNameMap.get(String(delivery.dismissedPlayer)) || strikerName
    : strikerName;

  let outcome = '';
  if (delivery.isWicket) {
    outcome = `OUT! ${dismissedName} (${buildDismissalText(delivery, playerNameMap)})`;
    if (delivery.totalRunsOnBall > 0) {
      outcome += ` + ${delivery.totalRunsOnBall} run(s)`;
    }
  } else if (delivery.extraType === 'Wide') {
    outcome = delivery.extraRuns > 1 ? `WIDE + ${delivery.extraRuns - 1} run(s)` : 'WIDE';
  } else if (delivery.extraType === 'NoBall') {
    outcome =
      delivery.runsOffBat > 0
        ? `NO BALL! + ${delivery.runsOffBat} run(s) off bat`
        : 'NO BALL!';
  } else if (delivery.extraType === 'Bye') {
    outcome = `${delivery.extraRuns} BYE(S)`;
  } else if (delivery.extraType === 'LegBye') {
    outcome = `${delivery.extraRuns} LEG BYE(S)`;
  } else if (delivery.runsOffBat === 6) {
    outcome = 'SIX! Massive hit!';
  } else if (delivery.runsOffBat === 4) {
    outcome = 'FOUR! Cracked to the boundary!';
  } else if (delivery.runsOffBat === 0) {
    outcome = 'Dot ball';
  } else {
    outcome = `${delivery.runsOffBat} run${delivery.runsOffBat > 1 ? 's' : ''}`;
  }

  return `${overLabel} ${bowlerName} to ${strikerName}, ${outcome}`;
}

/**
 * Pure calculation of a single ball delivery's effect under match rules.
 */
function computeDelivery(input, state, rules) {
  const ballsPerOver = rules.ballsPerOver || 6;
  const wideBase = rules.wideRuns !== undefined ? rules.wideRuns : 1;
  const noBallBase = rules.noBallRuns !== undefined ? rules.noBallRuns : 1;

  const extraType = input.extraType || 'None';
  const isWicket = Boolean(input.isWicket);
  const dismissalType = isWicket ? input.dismissalType || 'Bowled' : 'None';

  if (state.freeHitNext && isWicket && FREE_HIT_ILLEGAL_DISMISSALS.has(dismissalType)) {
    throw new Error(`"${dismissalType}" dismissal is not allowed on a Free Hit delivery (only Run out or Other).`);
  }

  let isLegalBall = true;
  if (extraType === 'Wide') isLegalBall = Boolean(rules.countWideAsBall);
  if (extraType === 'NoBall') isLegalBall = Boolean(rules.countNoBallAsBall);

  let runsOffBat = 0;
  let extraRuns = 0;
  let bowlerRunsConceded = 0;
  let batsmanBallsIncrement = 1;
  let runsForStrikeRotation = 0;

  if (extraType === 'None') {
    runsOffBat = Number(input.runsOffBat || 0);
    extraRuns = 0;
    bowlerRunsConceded = runsOffBat;
    batsmanBallsIncrement = 1;
    runsForStrikeRotation = runsOffBat;
  } else if (extraType === 'Wide') {
    const additional = Number(input.additionalRuns || 0);
    runsOffBat = 0;
    extraRuns = wideBase + additional;
    bowlerRunsConceded = extraRuns;
    batsmanBallsIncrement = 0;
    runsForStrikeRotation = additional;
  } else if (extraType === 'NoBall') {
    const additional = Number(input.additionalRuns || 0);
    runsOffBat = Number(input.runsOffBat || 0);
    extraRuns = noBallBase + additional;
    bowlerRunsConceded = extraRuns + runsOffBat;
    batsmanBallsIncrement = 1;
    runsForStrikeRotation = runsOffBat + additional;
  } else if (extraType === 'Bye' || extraType === 'LegBye') {
    runsOffBat = 0;
    extraRuns = Math.max(1, Number(input.extraRuns || input.runsOffBat || 1));
    bowlerRunsConceded = 0;
    batsmanBallsIncrement = 1;
    runsForStrikeRotation = extraRuns;
  }

  const totalRunsOnBall = runsOffBat + extraRuns;
  const isBoundaryFour =
    input.isBoundaryFour !== undefined
      ? Boolean(input.isBoundaryFour)
      : runsOffBat === 4 && (extraType === 'None' || extraType === 'NoBall');
  const isBoundarySix =
    input.isBoundarySix !== undefined
      ? Boolean(input.isBoundarySix)
      : runsOffBat === 6 && (extraType === 'None' || extraType === 'NoBall');

  const currentOverNumber = Math.floor(state.legalBalls / ballsPerOver);
  const ballInOver = isLegalBall ? (state.legalBalls % ballsPerOver) + 1 : state.legalBalls % ballsPerOver;
  const ballLabel = isLegalBall
    ? `${currentOverNumber}.${ballInOver}`
    : `${currentOverNumber}.${ballInOver} (${extraType === 'Wide' ? 'WD' : 'NB'})`;

  const dismissedPlayer = isWicket
    ? input.dismissedPlayer || input.striker
    : null;

  const bowlerCreditedWicket = isWicket && BOWLER_CREDITED_DISMISSALS.has(dismissalType);

  let nextFreeHit = state.freeHitNext;
  if (extraType === 'NoBall' && rules.freeHitOnNoBall) {
    nextFreeHit = true;
  } else if (isLegalBall) {
    nextFreeHit = false;
  }

  // Determine post-delivery striker & non-striker before end-of-over swap
  let nextStriker = input.striker;
  let nextNonStriker = input.nonStriker;

  if (runsForStrikeRotation % 2 === 1 && nextNonStriker) {
    [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
  }

  let needsNewBatsman = false;
  if (isWicket) {
    needsNewBatsman = true;
    const dismissedIdStr = String(dismissedPlayer);
    if (dismissalType === 'Run out' && input.crossedBeforeWicket) {
      // Crossed before run out: non-dismissed batsman occupies the opposite end of normal
      if (dismissedIdStr === String(input.striker)) {
        nextStriker = input.nonStriker;
        nextNonStriker = null;
      } else {
        nextStriker = null;
        nextNonStriker = input.striker;
      }
    } else {
      if (dismissedIdStr === String(nextStriker)) {
        nextStriker = null;
      } else if (nextNonStriker && dismissedIdStr === String(nextNonStriker)) {
        nextNonStriker = null;
      } else {
        nextStriker = null;
      }
    }
  }

  const legalBallsAfter = state.legalBalls + (isLegalBall ? 1 : 0);
  const overCompleted = isLegalBall && legalBallsAfter > 0 && legalBallsAfter % ballsPerOver === 0;

  if (overCompleted) {
    [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
  }

  return {
    overNumber: currentOverNumber,
    ballInOver,
    ballLabel,
    isLegalBall,
    runsOffBat,
    extraType,
    extraRuns,
    totalRunsOnBall,
    bowlerRunsConceded,
    batsmanBallsIncrement,
    isBoundaryFour,
    isBoundarySix,
    isFreeHit: Boolean(state.freeHitNext),
    isWicket,
    dismissalType,
    dismissedPlayer,
    fielder: isWicket ? input.fielder || null : null,
    bowlerCreditedWicket,
    crossedBeforeWicket: Boolean(input.crossedBeforeWicket),
    nextFreeHit,
    nextStriker,
    nextNonStriker,
    needsNewBatsman,
    overCompleted,
    legalBallsAfter
  };
}

/**
 * Deterministically reconstruct an entire innings scorecard and totals from its ordered deliveries.
 * Used after adding a ball, undoing a ball, or editing any past delivery.
 */
function rebuildInningsFromDeliveries(match, inningsDoc, deliveries, playerNameMap) {
  const rules = match.rules || {};
  const ballsPerOver = rules.ballsPerOver || 6;
  const maxWickets = rules.allowLastManBatting
    ? match.playersPerTeam
    : Math.max(1, match.playersPerTeam - 1);
  const maxLegalBalls = match.totalOvers * ballsPerOver;

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let freeHitNext = false;
  let lastCompletedOverBowler = null;

  const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 };

  const battingMap = new Map();
  let battingOrderCounter = 1;
  const ensureBatsman = (pid) => {
    if (!pid) return null;
    const key = String(pid);
    if (!battingMap.has(key)) {
      battingMap.set(key, {
        player: pid,
        battingOrder: battingOrderCounter++,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissalType: 'Not out',
        dismissalText: 'not out',
        dismissedByBowler: null,
        fielder: null
      });
    }
    return battingMap.get(key);
  };

  const bowlingMap = new Map();
  const ensureBowler = (pid) => {
    if (!pid) return null;
    const key = String(pid);
    if (!bowlingMap.has(key)) {
      bowlingMap.set(key, {
        player: pid,
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
        wides: 0,
        noBalls: 0
      });
    }
    return bowlingMap.get(key);
  };

  // Track over-by-over stats for accurate maiden calculation
  const overBuckets = new Map();

  for (const d of deliveries) {
    const strikerEntry = ensureBatsman(d.striker);
    ensureBatsman(d.nonStriker);
    const bowlerEntry = ensureBowler(d.bowler);

    totalRuns += d.totalRunsOnBall;
    if (d.isLegalBall) legalBalls += 1;

    if (d.extraType === 'Wide') {
      extras.wides += d.extraRuns;
      extras.total += d.extraRuns;
      if (bowlerEntry) bowlerEntry.wides += 1;
    } else if (d.extraType === 'NoBall') {
      extras.noBalls += d.extraRuns;
      extras.total += d.extraRuns;
      if (bowlerEntry) bowlerEntry.noBalls += 1;
    } else if (d.extraType === 'Bye') {
      extras.byes += d.extraRuns;
      extras.total += d.extraRuns;
    } else if (d.extraType === 'LegBye') {
      extras.legByes += d.extraRuns;
      extras.total += d.extraRuns;
    }

    if (strikerEntry) {
      strikerEntry.runs += d.runsOffBat;
      strikerEntry.ballsFaced += d.batsmanBallsIncrement;
      if (d.isBoundaryFour) strikerEntry.fours += 1;
      if (d.isBoundarySix) strikerEntry.sixes += 1;
    }

    if (bowlerEntry) {
      bowlerEntry.runsConceded += d.bowlerRunsConceded;
      if (d.isLegalBall) bowlerEntry.legalBalls += 1;
      if (d.bowlerCreditedWicket) bowlerEntry.wickets += 1;
    }

    if (d.isWicket) {
      totalWickets += 1;
      const outEntry = ensureBatsman(d.dismissedPlayer || d.striker);
      if (outEntry) {
        outEntry.isOut = true;
        outEntry.dismissalType = d.dismissalType;
        outEntry.dismissalText = buildDismissalText(d, playerNameMap);
        outEntry.dismissedByBowler = d.bowlerCreditedWicket ? d.bowler : null;
        outEntry.fielder = d.fielder || null;
      }
    }

    // Track over bucket for maidens
    if (!overBuckets.has(d.overNumber)) {
      overBuckets.set(d.overNumber, {
        legalBalls: 0,
        runsConceded: 0,
        bowlers: new Set()
      });
    }
    const bucket = overBuckets.get(d.overNumber);
    if (d.isLegalBall) bucket.legalBalls += 1;
    bucket.runsConceded += d.bowlerRunsConceded;
    bucket.bowlers.add(String(d.bowler));

    if (d.extraType === 'NoBall' && rules.freeHitOnNoBall) {
      freeHitNext = true;
    } else if (d.isLegalBall) {
      freeHitNext = false;
    }

    if (d.isLegalBall && legalBalls > 0 && legalBalls % ballsPerOver === 0) {
      lastCompletedOverBowler = d.bowler;
    }
  }

  // Ensure active striker/nonStriker/bowler appear even if they have 0 balls faced yet
  if (inningsDoc.striker) ensureBatsman(inningsDoc.striker);
  if (inningsDoc.nonStriker) ensureBatsman(inningsDoc.nonStriker);
  if (inningsDoc.currentBowler) ensureBowler(inningsDoc.currentBowler);

  // Assign maidens to bowlers
  for (const bucket of overBuckets.values()) {
    if (
      bucket.legalBalls === ballsPerOver &&
      bucket.runsConceded === 0 &&
      bucket.bowlers.size === 1
    ) {
      const [bowlerId] = [...bucket.bowlers];
      if (bowlingMap.has(bowlerId)) {
        bowlingMap.get(bowlerId).maidens += 1;
      }
    }
  }

  const battingScorecard = [...battingMap.values()]
    .sort((a, b) => a.battingOrder - b.battingOrder)
    .map((b) => ({
      ...b,
      strikeRate:
        b.ballsFaced > 0 ? Number(((b.runs / b.ballsFaced) * 100).toFixed(2)) : 0
    }));

  const bowlingScorecard = [...bowlingMap.values()].map((bw) => {
    const oversFloat = bw.legalBalls / ballsPerOver;
    return {
      ...bw,
      overs: formatOvers(bw.legalBalls, ballsPerOver),
      economy:
        oversFloat > 0 ? Number((bw.runsConceded / oversFloat).toFixed(2)) : 0
    };
  });

  // Determine completion
  let completionReason = '';
  let isCompleted = false;

  if (inningsDoc.inningsNumber === 2 && match.targetScore && totalRuns >= match.targetScore) {
    isCompleted = true;
    completionReason = 'TargetChased';
  } else if (totalWickets >= maxWickets) {
    isCompleted = true;
    completionReason = 'AllOut';
  } else if (legalBalls >= maxLegalBalls) {
    isCompleted = true;
    completionReason = 'OversCompleted';
  }

  return {
    totalRuns,
    totalWickets,
    legalBalls,
    oversDisplay: formatOvers(legalBalls, ballsPerOver),
    extras,
    freeHitNext,
    lastCompletedOverBowler,
    battingScorecard,
    bowlingScorecard,
    isCompleted,
    completionReason
  };
}

/**
 * Evaluate final match result once both innings are complete.
 */
function evaluateMatchResult(match, innings1, innings2) {
  const rules = match.rules || {};
  const maxWickets = rules.allowLastManBatting
    ? match.playersPerTeam
    : Math.max(1, match.playersPerTeam - 1);

  const r1 = innings1.totalRuns;
  const r2 = innings2.totalRuns;

  if (r2 > r1) {
    const wicketsRemaining = Math.max(1, maxWickets - innings2.totalWickets);
    return {
      winnerTeam: innings2.battingTeam._id || innings2.battingTeam,
      isTie: false,
      isDraw: false,
      wicketsRemaining,
      runsMargin: null
    };
  }
  if (r1 > r2) {
    return {
      winnerTeam: innings1.battingTeam._id || innings1.battingTeam,
      isTie: false,
      isDraw: false,
      wicketsRemaining: null,
      runsMargin: r1 - r2
    };
  }
  return {
    winnerTeam: null,
    isTie: true,
    isDraw: false,
    wicketsRemaining: null,
    runsMargin: 0
  };
}

module.exports = {
  BOWLER_CREDITED_DISMISSALS,
  FREE_HIT_ILLEGAL_DISMISSALS,
  formatOvers,
  buildDismissalText,
  buildCommentary,
  computeDelivery,
  rebuildInningsFromDeliveries,
  evaluateMatchResult
};
