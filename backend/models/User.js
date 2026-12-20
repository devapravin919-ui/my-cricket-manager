const mongoose = require('mongoose');

const USER_ROLES = ['Admin', 'User'];
const ACCOUNT_STATUSES = ['Active', 'Suspended'];

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      unique: true,
      required: true,
      trim: true
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters']
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address']
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      minlength: [7, 'Phone number must be at least 7 characters'],
      maxlength: [20, 'Phone number cannot exceed 20 characters']
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    profilePicture: {
      type: String,
      default: ''
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'User'
    },
    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'Active'
    },
    linkedPlayer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null
    },
    assignedTeams: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team'
      }
    ],
    coachInfo: {
      specialization: { type: String, trim: true, default: '' },
      experienceYears: { type: Number, min: 0, max: 60, default: null },
      certifications: { type: String, trim: true, default: '' },
      bio: { type: String, trim: true, maxlength: 500, default: '' }
    },
    managerInfo: {
      department: { type: String, trim: true, default: '' },
      responsibilities: { type: String, trim: true, default: '' },
      bio: { type: String, trim: true, maxlength: 500, default: '' }
    },
    resetTokenHash: {
      type: String,
      default: null,
      select: false
    },
    resetTokenExpiresAt: {
      type: Date,
      default: null,
      select: false
    },
    lastLoginAt: {
      type: Date,
      default: null
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });
userSchema.index({ linkedPlayer: 1 }, { sparse: true });
userSchema.index({ assignedTeams: 1 });

module.exports = mongoose.model('User', userSchema);
module.exports.USER_ROLES = USER_ROLES;
module.exports.ACCOUNT_STATUSES = ACCOUNT_STATUSES;
