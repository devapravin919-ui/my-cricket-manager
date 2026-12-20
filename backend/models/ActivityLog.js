const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    actorRole: {
      type: String,
      default: ''
    },
    action: {
      type: String,
      required: true,
      trim: true
    },
    targetType: {
      type: String,
      enum: ['User', 'Player', 'Team', 'Match', 'Settings', 'System'],
      required: true
    },
    targetId: {
      type: String,
      default: ''
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300
    },
    changes: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    details: {
      type: String,
      default: '',
      maxlength: 600
    }
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ actor: 1, createdAt: -1 });
activityLogSchema.index({ team: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
