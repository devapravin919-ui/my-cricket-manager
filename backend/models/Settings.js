const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    _id: { type: String, default: 'app-settings' },
    clubName: { type: String, default: 'My Cricket Manager' },
    defaultOvers: { type: Number, default: 10 },
    defaultPlayersPerTeam: { type: Number, default: 11 },
    defaultBallsPerOver: { type: Number, default: 6 },
    wideRuns: { type: Number, default: 1 },
    noBallRuns: { type: Number, default: 1 },
    freeHitOnNoBall: { type: Boolean, default: true },
    allowLastManBatting: { type: Boolean, default: false },
    theme: { type: String, enum: ['light', 'dark'], default: 'light' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
