require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');

const User = require('../models/User');
const Session = require('../models/Session');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const Player = require('../models/Player');
const Team = require('../models/Team');
const Match = require('../models/Match');
const Innings = require('../models/Innings');
const BallDelivery = require('../models/BallDelivery');
const Settings = require('../models/Settings');
const { Counter } = require('../models/Counter');

async function normalizeUserRoles() {
  // Collapse legacy multi-role values into exact two-role model: Admin vs User
  await User.collection.updateMany({ role: 'Super Admin' }, { $set: { role: 'Admin' } });
  await User.collection.updateMany(
    { role: { $in: ['Coach', 'Team Manager', 'Player'] } },
    { $set: { role: 'User' } }
  );

  const adminCount = await User.countDocuments({ role: 'Admin' });
  if (adminCount === 0) {
    // Promote the primary club owner (creator of players/teams, or earliest user) to Admin
    const samplePlayer = await Player.findOne({ createdBy: { $ne: null } }).select('createdBy').lean();
    const ownerId = samplePlayer?.createdBy;
    if (ownerId) {
      await User.findByIdAndUpdate(ownerId, { $set: { role: 'Admin' } });
    } else {
      const firstUser = await User.findOne().sort({ createdAt: 1 }).select('_id').lean();
      if (firstUser) {
        await User.findByIdAndUpdate(firstUser._id, { $set: { role: 'Admin' } });
      }
    }
  }
}

async function runMigrations() {
  const models = [
    User,
    Session,
    ActivityLog,
    Notification,
    Player,
    Team,
    Match,
    Innings,
    BallDelivery,
    Settings,
    Counter
  ];

  await normalizeUserRoles();

  const summary = [];
  for (const Model of models) {
    await Model.syncIndexes();
    const count = await Model.countDocuments();
    summary.push({ collection: Model.collection.name, count });
  }
  return summary;
}

if (require.main === module) {
  (async () => {
    await connectDB();
    const summary = await runMigrations();
    console.log('Database migration & index sync complete:');
    console.table(summary);
    await mongoose.disconnect();
    process.exit(0);
  })();
}

module.exports = { runMigrations, normalizeUserRoles };
