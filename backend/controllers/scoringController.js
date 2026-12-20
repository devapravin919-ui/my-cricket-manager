const Match = require('../models/Match');
const Innings = require('../models/Innings');
const BallDelivery = require('../models/BallDelivery');
const Player = require('../models/Player');
const Team = require('../models/Team');
const {
  computeDelivery,
  rebuildInningsFromDeliveries,
  evaluateMatchResult,
  buildCommentary
} = require('../services/scoringEngine');
const { logActivity } = require('../utils/activityLogger');

async function loadOwnedMatch(matchId) {
  const match = await Match.findById(matchId);
  if (!match) return { errorStatus: 404, errorMessage: 'Match not found' };
  return { match };
}

async function buildPlayerNameMap(match) {
  const ids = [
    ...(match.teamAPlayers || []),
    ...(match.teamBPlayers || [])
  ];
  const players = await Player.find({ _id: { $in: ids } }).select('fullName').lean();
  const map = new Map();
  for (const p of players) map.set(String(p._id), p.fullName);
  return map;
}

async function suggestPlayerOfTheMatch(matchId) {
  const inningsList = await Innings.find({ match: matchId }).lean();
  const scores = new Map();
  for (const inn of inningsList) {
    for (const b of inn.battingScorecard || []) {
      const k = String(b.player);
      scores.set(k, (scores.get(k) || 0) + (b.runs || 0) * 1.2 + (b.fours || 0) + (b.sixes || 0) * 2);
    }
    for (const bw of inn.bowlingScorecard || []) {
      const k = String(bw.player);
      scores.set(k, (scores.get(k) || 0) + (bw.wickets || 0) * 25 + (bw.maidens || 0) * 8);
    }
  }
  let bestId = null;
  let bestScore = -1;
  for (const [pid, sc] of scores.entries()) {
    if (sc > bestScore) {
      bestScore = sc;
      bestId = pid;
    }
  }
  return bestId;
}

async function finalizeMatch(match, innings1, innings2, forceDraw = false) {
  if (forceDraw) {
    match.status = 'Completed';
    match.completedAt = new Date();
    match.result = {
      winnerTeam: null,
      isTie: false,
      isDraw: true,
      marginText: 'Match Drawn',
      playerOfTheMatch: match.result?.playerOfTheMatch || (await suggestPlayerOfTheMatch(match._id))
    };
    await match.save();
    return;
  }

  const [team1, team2] = await Promise.all([
    Team.findById(innings1.battingTeam).select('name').lean(),
    Team.findById(innings2.battingTeam).select('name').lean()
  ]);

  const outcome = evaluateMatchResult(match, innings1, innings2);
  let marginText = 'Match Tied';
  if (!outcome.isTie) {
    if (outcome.wicketsRemaining !== null) {
      marginText = `${team2?.name || 'Chasing team'} won by ${outcome.wicketsRemaining} wicket${
        outcome.wicketsRemaining > 1 ? 's' : ''
      }`;
    } else {
      marginText = `${team1?.name || 'Defending team'} won by ${outcome.runsMargin} run${
        outcome.runsMargin > 1 ? 's' : ''
      }`;
    }
  }

  const potm = match.result?.playerOfTheMatch || (await suggestPlayerOfTheMatch(match._id));
  match.status = 'Completed';
  match.completedAt = new Date();
  match.result = {
    winnerTeam: outcome.winnerTeam,
    isTie: outcome.isTie,
    isDraw: false,
    marginText,
    playerOfTheMatch: potm
  };
  await match.save();
}

async function syncInningsAndMatchState(match, innings, deliveries) {
  const playerNameMap = await buildPlayerNameMap(match);
  const rebuilt = rebuildInningsFromDeliveries(match, innings, deliveries, playerNameMap);

  innings.totalRuns = rebuilt.totalRuns;
  innings.totalWickets = rebuilt.totalWickets;
  innings.legalBalls = rebuilt.legalBalls;
  innings.oversDisplay = rebuilt.oversDisplay;
  innings.extras = rebuilt.extras;
  innings.freeHitNext = rebuilt.freeHitNext;
  innings.lastCompletedOverBowler = rebuilt.lastCompletedOverBowler;
  innings.battingScorecard = rebuilt.battingScorecard;
  innings.bowlingScorecard = rebuilt.bowlingScorecard;

  if (rebuilt.isCompleted) {
    innings.status = 'Completed';
    innings.completionReason = rebuilt.completionReason;
    innings.needsNewBatsman = false;
    innings.needsNewBowler = false;
  } else if (innings.status === 'Completed') {
    innings.status = 'InProgress';
    innings.completionReason = '';
  }

  await innings.save();

  if (innings.inningsNumber === 1) {
    if (innings.status === 'Completed') {
      match.targetScore = innings.totalRuns + 1;
      match.currentInningsNumber = 2;
      await match.save();

      const existingInn2 = await Innings.findOne({ match: match._id, inningsNumber: 2 });
      if (!existingInn2) {
        await Innings.create({
          match: match._id,
          inningsNumber: 2,
          battingTeam: innings.bowlingTeam,
          bowlingTeam: innings.battingTeam,
          status: 'InProgress',
          createdBy: match.createdBy
        });
      }
    } else if (match.status === 'Completed') {
      match.status = 'Live';
      match.completedAt = null;
      match.result = { winnerTeam: null, isTie: false, isDraw: false, marginText: '', playerOfTheMatch: null };
      await match.save();
    }
  } else if (innings.inningsNumber === 2) {
    if (innings.status === 'Completed') {
      const innings1 = await Innings.findOne({ match: match._id, inningsNumber: 1 });
      await finalizeMatch(match, innings1, innings, false);
    } else if (match.status === 'Completed') {
      match.status = 'Live';
      match.completedAt = null;
      match.result = { winnerTeam: null, isTie: false, isDraw: false, marginText: '', playerOfTheMatch: null };
      await match.save();
    }
  }

  return rebuilt;
}

exports.setPlayers = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { inningsNumber, striker, nonStriker, currentBowler } = req.body;

    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    const innNum = inningsNumber || match.currentInningsNumber;
    const innings = await Innings.findOne({ match: matchId, inningsNumber: innNum });
    if (!innings) return res.status(404).json({ message: 'Innings not found' });

    if (striker && nonStriker && String(striker) === String(nonStriker)) {
      return res.status(400).json({ message: 'Striker and non-striker must be different players.' });
    }

    if (striker !== undefined) innings.striker = striker || null;
    if (nonStriker !== undefined) innings.nonStriker = nonStriker || null;
    if (currentBowler !== undefined) {
      innings.currentBowler = currentBowler || null;
      if (currentBowler) innings.needsNewBowler = false;
    }

    if (innings.striker && (innings.nonStriker || match.rules?.allowLastManBatting)) {
      innings.needsNewBatsman = false;
    }

    const deliveries = await BallDelivery.find({ innings: innings._id }).sort({ sequence: 1 }).lean();
    await syncInningsAndMatchState(match, innings, deliveries);

    res.json({ message: 'Active players updated' });
  } catch (err) {
    next(err);
  }
};

exports.swapStrike = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { inningsNumber } = req.body;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    const innings = await Innings.findOne({
      match: matchId,
      inningsNumber: inningsNumber || match.currentInningsNumber
    });
    if (!innings) return res.status(404).json({ message: 'Innings not found' });

    const temp = innings.striker;
    innings.striker = innings.nonStriker;
    innings.nonStriker = temp;
    await innings.save();

    res.json({ message: 'Strike swapped' });
  } catch (err) {
    next(err);
  }
};

exports.recordBall = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    if (match.status === 'Completed') {
      return res.status(400).json({ message: 'Match is already completed.' });
    }
    if (match.status === 'Paused') {
      return res.status(400).json({ message: 'Match is paused. Resume scoring to record deliveries.' });
    }

    const innNum = req.body.inningsNumber || match.currentInningsNumber;
    const innings = await Innings.findOne({ match: match._id, inningsNumber: innNum });
    if (!innings) return res.status(404).json({ message: 'Innings not found' });
    if (innings.status === 'Completed') {
      return res.status(400).json({ message: 'This innings is already completed.' });
    }
    if (innings.needsNewBatsman) {
      return res.status(400).json({ message: 'Select a replacement batsman before bowling the next ball.' });
    }
    if (innings.needsNewBowler) {
      return res.status(400).json({ message: 'Over completed. Please select the next bowler.' });
    }

    const striker = req.body.striker || innings.striker;
    const nonStriker = req.body.nonStriker !== undefined ? req.body.nonStriker : innings.nonStriker;
    const bowler = req.body.bowler || innings.currentBowler;

    if (!striker || !bowler) {
      return res.status(400).json({ message: 'Striker and current bowler must be selected first.' });
    }
    if (!match.rules?.allowLastManBatting && !nonStriker) {
      return res.status(400).json({ message: 'Non-striker must be selected.' });
    }

    const maxOversPerBowler = match.rules?.maxOversPerBowler || 0;
    const bpo = match.rules?.ballsPerOver || 6;
    if (maxOversPerBowler > 0) {
      const bowlerCard = innings.bowlingScorecard.find((b) => String(b.player) === String(bowler));
      if (bowlerCard && bowlerCard.legalBalls >= maxOversPerBowler * bpo) {
        return res.status(400).json({
          message: `This bowler has already completed the maximum ${maxOversPerBowler} over(s).`
        });
      }
    }

    const calc = computeDelivery(
      { ...req.body, striker, nonStriker, bowler },
      { legalBalls: innings.legalBalls, freeHitNext: innings.freeHitNext },
      match.rules || {}
    );

    const lastBall = await BallDelivery.findOne({ innings: innings._id }).sort({ sequence: -1 }).lean();
    const nextSeq = lastBall ? lastBall.sequence + 1 : 1;

    const playerNameMap = await buildPlayerNameMap(match);
    const deliveryData = {
      match: match._id,
      innings: innings._id,
      inningsNumber: innings.inningsNumber,
      sequence: nextSeq,
      overNumber: calc.overNumber,
      ballInOver: calc.ballInOver,
      ballLabel: calc.ballLabel,
      isLegalBall: calc.isLegalBall,
      striker,
      nonStriker: nonStriker || striker,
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
      crossedBeforeWicket: calc.crossedBeforeWicket,
      createdBy: req.user._id
    };

    deliveryData.commentary = buildCommentary(deliveryData, calc.ballLabel, playerNameMap);
    const created = await BallDelivery.create(deliveryData);

    innings.striker = calc.nextStriker;
    innings.nonStriker = calc.nextNonStriker;
    innings.needsNewBatsman = calc.needsNewBatsman;
    if (calc.overCompleted) {
      innings.needsNewBowler = true;
      innings.lastCompletedOverBowler = bowler;
      innings.currentBowler = null;
    }

    const allDeliveries = await BallDelivery.find({ innings: innings._id }).sort({ sequence: 1 }).lean();
    await syncInningsAndMatchState(match, innings, allDeliveries);

    res.status(201).json({ delivery: created });
  } catch (err) {
    if (err.message && err.message.includes('Free Hit')) {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  }
};

exports.undoLastBall = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    let innings = await Innings.findOne({ match: match._id, inningsNumber: 2 });
    let lastDelivery = innings
      ? await BallDelivery.findOne({ innings: innings._id }).sort({ sequence: -1 })
      : null;

    if (!lastDelivery) {
      innings = await Innings.findOne({ match: match._id, inningsNumber: 1 });
      lastDelivery = innings
        ? await BallDelivery.findOne({ innings: innings._id }).sort({ sequence: -1 })
        : null;
      if (lastDelivery && match.currentInningsNumber === 2) {
        await Innings.deleteOne({ match: match._id, inningsNumber: 2 });
        match.currentInningsNumber = 1;
        match.targetScore = null;
        await match.save();
      }
    }

    if (!lastDelivery || !innings) {
      return res.status(400).json({ message: 'No deliveries to undo.' });
    }

    innings.striker = lastDelivery.striker;
    innings.nonStriker = lastDelivery.nonStriker;
    innings.currentBowler = lastDelivery.bowler;
    innings.needsNewBatsman = false;
    innings.needsNewBowler = false;
    innings.status = 'InProgress';
    innings.completionReason = '';

    await lastDelivery.deleteOne();

    const remaining = await BallDelivery.find({ innings: innings._id }).sort({ sequence: 1 }).lean();
    await syncInningsAndMatchState(match, innings, remaining);

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'BALL_UNDONE',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Undid delivery ${lastDelivery.ballLabel} in ${match.matchName}`
    });

    res.json({ message: 'Last delivery undone successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.editBall = async (req, res, next) => {
  try {
    const { matchId, ballId } = req.params;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    const targetBall = await BallDelivery.findOne({ _id: ballId, match: match._id });
    if (!targetBall) return res.status(404).json({ message: 'Delivery not found' });

    const innings = await Innings.findById(targetBall.innings);
    const allDeliveries = await BallDelivery.find({ innings: innings._id }).sort({ sequence: 1 });

    const playerNameMap = await buildPlayerNameMap(match);
    const rules = match.rules || {};

    let legalCount = 0;
    let freeHitActive = false;

    for (const d of allDeliveries) {
      const isTarget = String(d._id) === String(ballId);
      const input = isTarget
        ? {
            striker: req.body.striker || d.striker,
            nonStriker: req.body.nonStriker || d.nonStriker,
            bowler: req.body.bowler || d.bowler,
            runsOffBat: req.body.runsOffBat !== undefined ? Number(req.body.runsOffBat) : d.runsOffBat,
            extraType: req.body.extraType !== undefined ? req.body.extraType : d.extraType,
            additionalRuns:
              req.body.additionalRuns !== undefined
                ? Number(req.body.additionalRuns)
                : d.extraType === 'Wide'
                  ? Math.max(0, d.extraRuns - (rules.wideRuns ?? 1))
                  : d.extraType === 'NoBall'
                    ? Math.max(0, d.extraRuns - (rules.noBallRuns ?? 1))
                    : 0,
            extraRuns: req.body.extraRuns !== undefined ? Number(req.body.extraRuns) : d.extraRuns,
            isWicket: req.body.isWicket !== undefined ? Boolean(req.body.isWicket) : d.isWicket,
            dismissalType: req.body.dismissalType || d.dismissalType,
            dismissedPlayer: req.body.dismissedPlayer || d.dismissedPlayer,
            fielder: req.body.fielder !== undefined ? req.body.fielder : d.fielder,
            crossedBeforeWicket:
              req.body.crossedBeforeWicket !== undefined
                ? Boolean(req.body.crossedBeforeWicket)
                : d.crossedBeforeWicket
          }
        : {
            striker: d.striker,
            nonStriker: d.nonStriker,
            bowler: d.bowler,
            runsOffBat: d.runsOffBat,
            extraType: d.extraType,
            additionalRuns:
              d.extraType === 'Wide'
                ? Math.max(0, d.extraRuns - (rules.wideRuns ?? 1))
                : d.extraType === 'NoBall'
                  ? Math.max(0, d.extraRuns - (rules.noBallRuns ?? 1))
                  : 0,
            extraRuns: d.extraRuns,
            isWicket: d.isWicket,
            dismissalType: d.dismissalType,
            dismissedPlayer: d.dismissedPlayer,
            fielder: d.fielder,
            crossedBeforeWicket: d.crossedBeforeWicket
          };

      const calc = computeDelivery(
        input,
        { legalBalls: legalCount, freeHitNext: freeHitActive },
        rules
      );

      d.striker = input.striker;
      d.nonStriker = input.nonStriker;
      d.bowler = input.bowler;
      d.overNumber = calc.overNumber;
      d.ballInOver = calc.ballInOver;
      d.ballLabel = calc.ballLabel;
      d.isLegalBall = calc.isLegalBall;
      d.runsOffBat = calc.runsOffBat;
      d.extraType = calc.extraType;
      d.extraRuns = calc.extraRuns;
      d.totalRunsOnBall = calc.totalRunsOnBall;
      d.bowlerRunsConceded = calc.bowlerRunsConceded;
      d.batsmanBallsIncrement = calc.batsmanBallsIncrement;
      d.isBoundaryFour = calc.isBoundaryFour;
      d.isBoundarySix = calc.isBoundarySix;
      d.isFreeHit = calc.isFreeHit;
      d.isWicket = calc.isWicket;
      d.dismissalType = calc.dismissalType;
      d.dismissedPlayer = calc.dismissedPlayer;
      d.fielder = calc.fielder;
      d.bowlerCreditedWicket = calc.bowlerCreditedWicket;
      d.crossedBeforeWicket = calc.crossedBeforeWicket;
      d.commentary = buildCommentary(d, calc.ballLabel, playerNameMap);

      await d.save();
      legalCount = calc.legalBallsAfter;
      freeHitActive = calc.nextFreeHit;
    }

    const updatedDeliveries = await BallDelivery.find({ innings: innings._id }).sort({ sequence: 1 }).lean();
    await syncInningsAndMatchState(match, innings, updatedDeliveries);

    if (innings.inningsNumber === 1) {
      const inn2 = await Innings.findOne({ match: match._id, inningsNumber: 2 });
      if (inn2) {
        match.targetScore = innings.totalRuns + 1;
        await match.save();
        const inn2Del = await BallDelivery.find({ innings: inn2._id }).sort({ sequence: 1 }).lean();
        await syncInningsAndMatchState(match, inn2, inn2Del);
      }
    }

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'BALL_EDITED',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Edited delivery ${targetBall.ballLabel} in ${match.matchName}`,
      details: `Updated to ${targetBall.runsOffBat} bat / ${targetBall.extraType} (${targetBall.isWicket ? targetBall.dismissalType : 'no wicket'})`
    });

    res.json({ message: 'Delivery updated and scorecard recalculated.' });
  } catch (err) {
    if (err.message && err.message.includes('Free Hit')) {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  }
};

exports.pauseOrResumeMatch = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    if (match.status === 'Completed') {
      return res.status(400).json({ message: 'Completed match cannot be paused.' });
    }

    const nextStatus = match.status === 'Paused' ? 'Live' : 'Paused';
    match.status = nextStatus;
    await match.save();

    const innings = await Innings.findOne({
      match: match._id,
      inningsNumber: match.currentInningsNumber
    });
    if (innings && innings.status !== 'Completed') {
      innings.status = nextStatus === 'Paused' ? 'Paused' : 'InProgress';
      await innings.save();
    }

    res.json({ status: match.status });
  } catch (err) {
    next(err);
  }
};

exports.endInningsManually = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    const innings = await Innings.findOne({
      match: match._id,
      inningsNumber: match.currentInningsNumber
    });
    if (!innings) return res.status(404).json({ message: 'Active innings not found' });

    innings.status = 'Completed';
    innings.completionReason = 'ManualEnd';
    innings.needsNewBatsman = false;
    innings.needsNewBowler = false;
    await innings.save();

    if (innings.inningsNumber === 1) {
      match.targetScore = innings.totalRuns + 1;
      match.currentInningsNumber = 2;
      match.status = 'Live';
      await match.save();

      const existingInn2 = await Innings.findOne({ match: match._id, inningsNumber: 2 });
      if (!existingInn2) {
        await Innings.create({
          match: match._id,
          inningsNumber: 2,
          battingTeam: innings.bowlingTeam,
          bowlingTeam: innings.battingTeam,
          status: 'InProgress',
          createdBy: req.user._id
        });
      }
      return res.json({ message: '1st Innings ended. 2nd Innings started!' });
    } else {
      const inn1 = await Innings.findOne({ match: match._id, inningsNumber: 1 });
      await finalizeMatch(match, inn1, innings, Boolean(req.body.asDraw));
      return res.json({ message: 'Match completed!', result: match.result });
    }
  } catch (err) {
    next(err);
  }
};

exports.completeMatch = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { asDraw = false, playerOfTheMatch } = req.body;
    const { match, errorStatus, errorMessage } = await loadOwnedMatch(matchId, req.user._id);
    if (!match) return res.status(errorStatus).json({ message: errorMessage });

    const innings1 = await Innings.findOne({ match: match._id, inningsNumber: 1 });
    let innings2 = await Innings.findOne({ match: match._id, inningsNumber: 2 });

    if (innings1 && innings1.status !== 'Completed') {
      innings1.status = 'Completed';
      innings1.completionReason = 'ManualEnd';
      await innings1.save();
    }
    if (!innings2 && innings1) {
      innings2 = await Innings.create({
        match: match._id,
        inningsNumber: 2,
        battingTeam: innings1.bowlingTeam,
        bowlingTeam: innings1.battingTeam,
        status: 'Completed',
        completionReason: 'ManualEnd',
        createdBy: req.user._id
      });
    } else if (innings2 && innings2.status !== 'Completed') {
      innings2.status = 'Completed';
      innings2.completionReason = 'ManualEnd';
      await innings2.save();
    }

    if (playerOfTheMatch) {
      match.result.playerOfTheMatch = playerOfTheMatch;
    }

    await finalizeMatch(match, innings1, innings2, Boolean(asDraw));

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'MATCH_COMPLETED',
      targetType: 'Match',
      targetId: match.matchId,
      summary: `Completed match ${match.matchName} (${match.matchId})`,
      details: match.result?.marginText || ''
    });

    res.json({ message: 'Match marked as completed.', result: match.result });
  } catch (err) {
    next(err);
  }
};
