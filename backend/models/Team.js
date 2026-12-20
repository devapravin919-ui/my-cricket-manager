const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema(
  {
    teamId: {
      type: String,
      unique: true,
      required: true,
      trim: true
    },
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [80, 'Team name cannot exceed 80 characters']
    },
    normalizedName: {
      type: String,
      lowercase: true,
      trim: true
    },
    logo: {
      type: String,
      default: ''
    },
    location: {
      type: String,
      required: [true, 'Team location is required'],
      trim: true,
      maxlength: [100, 'Location cannot exceed 100 characters']
    },
    players: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Player'
      }
    ],
    captain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null
    },
    wicketkeeper: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null
    },
    playingXI: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Player'
      }
    ],
    coaches: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    managers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

teamSchema.pre('save', function (next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase();
  }
  next();
});

teamSchema.index({ createdBy: 1, normalizedName: 1 }, { unique: true });
teamSchema.index({ coaches: 1 });
teamSchema.index({ managers: 1 });

module.exports = mongoose.model('Team', teamSchema);
