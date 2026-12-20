const mongoose = require('mongoose');

const battingEntrySchema = new mongoose.Schema(
  {
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    battingOrder: { type: Number, default: 1 },
    runs: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    strikeRate: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissalType: { type: String, default: 'Not out' },
    dismissalText: { type: String, default: 'not out' },
    dismissedByBowler: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    fielder: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null }
  },
  { _id: false }
);

const bowlingEntrySchema = new mongoose.Schema(
  {
    player: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    maidens: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    economy: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 }
  },
  { _id: false }
);

const inningsSchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true
    },
    inningsNumber: {
      type: Number,
      enum: [1, 2],
      required: true
    },
    battingTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true
    },
    bowlingTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: true
    },
    totalRuns: { type: Number, default: 0 },
    totalWickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    oversDisplay: { type: String, default: '0.0' },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
      total: { type: Number, default: 0 }
    },
    striker: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    nonStriker: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    currentBowler: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    lastCompletedOverBowler: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    freeHitNext: { type: Boolean, default: false },
    needsNewBatsman: { type: Boolean, default: false },
    needsNewBowler: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['NotStarted', 'InProgress', 'Paused', 'Completed'],
      default: 'NotStarted'
    },
    completionReason: {
      type: String,
      default: ''
    },
    battingScorecard: [battingEntrySchema],
    bowlingScorecard: [bowlingEntrySchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

inningsSchema.index({ match: 1, inningsNumber: 1 }, { unique: true });

module.exports = mongoose.model('Innings', inningsSchema);
