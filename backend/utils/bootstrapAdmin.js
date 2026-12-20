require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const { getNextSequenceId } = require('../models/Counter');
const { hashPassword, validateEmail, validatePasswordStrength } = require('../utils/password');

async function bootstrapAdmin({ fullName, email, phoneNumber, password }) {
  const existingCount = await User.countDocuments({ role: 'Admin' });
  if (existingCount > 0) {
    return { created: false, message: 'An Admin account already exists.' };
  }
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be provided.');
  }
  if (!validateEmail(email)) {
    throw new Error('Invalid ADMIN_EMAIL format.');
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) throw new Error(pwErr);

  const userId = await getNextSequenceId('user', 'USR', 4);
  const passwordHash = await hashPassword(password);
  const user = await User.create({
    userId,
    fullName: (fullName || 'Club Admin').trim(),
    email: email.trim().toLowerCase(),
    phoneNumber: (phoneNumber || '9999999999').trim(),
    passwordHash,
    role: 'Admin',
    status: 'Active'
  });
  return { created: true, userId: user.userId, email: user.email };
}

if (require.main === module) {
  (async () => {
    await connectDB();
    const res = await bootstrapAdmin({
      fullName: process.env.ADMIN_NAME || 'Club Admin',
      email: process.env.ADMIN_EMAIL,
      phoneNumber: process.env.ADMIN_PHONE || '9999999999',
      password: process.env.ADMIN_PASSWORD
    });
    console.log(res);
    await mongoose.disconnect();
    process.exit(0);
  })().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}

module.exports = { bootstrapAdmin, bootstrapSuperAdmin: bootstrapAdmin };
