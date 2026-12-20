const mongoose = require('mongoose');

const matchRulesSchema = new mongoose.Schema(
  {
    ballsPerOver: { type: Number, default: 6, min: 4, max: 8 },
    wideRuns: { type: Number, default: 1, min: 0, max: 4 },
    noBallRuns: { type: Number, default: 1, min: 0, max: 4 },
    countWideAsBall: { type: Boolean, default: false },
    countNoBallAsBall: { type: Boolean, default: false },
    freeHitOnNoBall: { type: Boolean, default: true },
    allowLastManBatting: { type: Boolean, default: false },
    maxOversPerBowler: { type: Number, default: 0, min: 0 }
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      unique: true,
      required: true,
      trim: true
    },
    matchName: {
      type: String,
      required: [true, 'Match name is required'],
      trim: true,
      maxlength: [120, 'Match name cannot exceed 120 characters']
    },
    matchDate: {
      type: Date,
      required: [true, 'Match date is required']
    },
    ground: {
      type: String,
      required: [true, 'Ground/location is required'],
      trim: true,
      maxlength: [120, 'Ground cannot exceed 120 characters']
    },
    teamA: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: [true, 'Team A is required']
    },
    teamB: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: [true, 'Team B is required']
    },
    oversFormat: {
      type: String,
      enum: ['5', '6', '10', '12', '15', '20', 'custom'],
      default: '10'
    },
    totalOvers: {
      type: Number,
      required: true,
      min: [1, 'Match must have at least 1 over'],
      max: [50, 'Match cannot exceed 50 overs']
    },
    playersPerTeam: {
      type: Number,
      required: true,
      min: [2, 'At least 2 players per team required'],
      max: [15, 'Cannot exceed 15 players per team'],
      default: 11
    },
    tossWinner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: [true, 'Toss winner is required']
    },
    tossDecision: {
      type: String,
      enum: ['Bat', 'Bowl'],
      required: [true, 'Toss decision is required']
    },
    teamAPlayers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Player'
      }
    ],
    teamBPlayers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Player'
      }
    ],
    matchType: {
      type: String,
      enum: ['Friendly', 'Practice', 'Tournament'],
      default: 'Friendly'
    },
    rules: {
      type: matchRulesSchema,
      default: () => ({})
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Live', 'Paused', 'Completed'],
      default: 'Upcoming'
    },
    currentInningsNumber: {
      type: Number,
      enum: [1, 2],
      default: 1
    },
    targetScore: {
      type: Number,
      default: null
    },
    result: {
      winnerTeam: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team',
        default: null
      },
      isTie: { type: Boolean, default: false },
      isDraw: { type: Boolean, default: false },
      marginText: { type: String, default: '' },
      playerOfTheMatch: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Player',
        default: null
      }
    },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

matchSchema.index({ matchDate: -1 });
matchSchema.index({ status: 1 });

module.exports = mongoose.model('Match', matchSchema);
