const mongoose = require('mongoose');

const ballDeliverySchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true
    },
    innings: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Innings',
      required: true
    },
    inningsNumber: {
      type: Number,
      enum: [1, 2],
      required: true
    },
    sequence: {
      type: Number,
      required: true
    },
    overNumber: {
      type: Number,
      required: true
    },
    ballInOver: {
      type: Number,
      required: true
    },
    ballLabel: {
      type: String,
      required: true
    },
    isLegalBall: {
      type: Boolean,
      required: true
    },
    striker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      required: true
    },
    nonStriker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      required: true
    },
    bowler: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      required: true
    },
    runsOffBat: {
      type: Number,
      default: 0,
      min: 0,
      max: 6
    },
    extraType: {
      type: String,
      enum: ['None', 'Wide', 'NoBall', 'Bye', 'LegBye'],
      default: 'None'
    },
    extraRuns: {
      type: Number,
      default: 0,
      min: 0
    },
    totalRunsOnBall: {
      type: Number,
      default: 0,
      min: 0
    },
    bowlerRunsConceded: {
      type: Number,
      default: 0,
      min: 0
    },
    batsmanBallsIncrement: {
      type: Number,
      default: 1,
      min: 0,
      max: 1
    },
    isBoundaryFour: {
      type: Boolean,
      default: false
    },
    isBoundarySix: {
      type: Boolean,
      default: false
    },
    isFreeHit: {
      type: Boolean,
      default: false
    },
    isWicket: {
      type: Boolean,
      default: false
    },
    dismissalType: {
      type: String,
      enum: ['None', 'Bowled', 'Caught', 'LBW', 'Run out', 'Stumped', 'Hit wicket', 'Other'],
      default: 'None'
    },
    dismissedPlayer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null
    },
    fielder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null
    },
    bowlerCreditedWicket: {
      type: Boolean,
      default: false
    },
    crossedBeforeWicket: {
      type: Boolean,
      default: false
    },
    commentary: {
      type: String,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

ballDeliverySchema.index({ innings: 1, sequence: 1 }, { unique: true });
ballDeliverySchema.index({ match: 1, inningsNumber: 1, sequence: 1 });

module.exports = mongoose.model('BallDelivery', ballDeliverySchema);
