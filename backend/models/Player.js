const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema(
  {
    playerId: {
      type: String,
      unique: true,
      required: true,
      trim: true
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters']
    },
    normalizedName: {
      type: String,
      lowercase: true,
      trim: true
    },
    profilePhoto: {
      type: String,
      default: ''
    },
    age: {
      type: Number,
      required: [true, 'Age is required'],
      min: [5, 'Age must be at least 5'],
      max: [90, 'Age cannot exceed 90']
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: ''
    },
    area: {
      type: String,
      required: [true, 'Area/location is required'],
      trim: true,
      maxlength: [100, 'Area cannot exceed 100 characters']
    },
    normalizedArea: {
      type: String,
      lowercase: true,
      trim: true
    },
    playingRole: {
      type: String,
      enum: ['Batsman', 'Bowler', 'All-rounder', 'Wicketkeeper'],
      required: [true, 'Playing role is required']
    },
    battingStyle: {
      type: String,
      enum: ['Right-hand', 'Left-hand'],
      required: [true, 'Batting style is required']
    },
    bowlingStyle: {
      type: String,
      enum: ['Fast', 'Medium', 'Spin', 'None'],
      required: [true, 'Bowling style is required']
    },
    jerseyNumber: {
      type: Number,
      required: [true, 'Jersey number is required'],
      min: [0, 'Jersey number must be 0 or greater'],
      max: [999, 'Jersey number cannot exceed 999']
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Notes cannot exceed 500 characters']
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    dateOfBirth: {
      type: Date,
      default: null
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other', ''],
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

playerSchema.pre('save', function (next) {
  if (this.fullName) {
    this.normalizedName = this.fullName.trim().toLowerCase();
  }
  if (this.area) {
    this.normalizedArea = this.area.trim().toLowerCase();
  }
  next();
});

playerSchema.index({ normalizedName: 1, normalizedArea: 1 });
playerSchema.index({ playingRole: 1 });
playerSchema.index({ user: 1 }, { sparse: true });

module.exports = mongoose.model('Player', playerSchema);
