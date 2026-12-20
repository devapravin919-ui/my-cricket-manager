const crypto = require('crypto');
const User = require('../models/User');
const Session = require('../models/Session');
const Notification = require('../models/Notification');
const { getNextSequenceId } = require('../models/Counter');
const {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  validateEmail,
  validatePhone,
  sanitizeUser
} = require('../utils/password');
const {
  createSession,
  clearSessionCookie,
  sha256
} = require('../middleware/authMiddleware');
const { logActivity } = require('../utils/activityLogger');

exports.register = async (req, res, next) => {
  try {
    const { fullName, email, phoneNumber, password, confirmPassword } = req.body;

    if (!fullName || !email || !phoneNumber || !password || !confirmPassword) {
      return res.status(400).json({ message: 'All registration fields are required.' });
    }
    if (fullName.trim().length < 2) {
      return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }
    if (!validatePhone(phoneNumber)) {
      return res.status(400).json({ message: 'Please provide a valid phone number (7-20 digits).' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Password and confirm password do not match.' });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        message: 'An account with this email address already exists.'
      });
    }

    const userId = await getNextSequenceId('user', 'USR', 4);
    const passwordHash = await hashPassword(password);

    // Public registration always assigns read-only User role to prevent privilege escalation
    const user = await User.create({
      userId,
      fullName: fullName.trim(),
      email: normalizedEmail,
      phoneNumber: phoneNumber.trim(),
      passwordHash,
      role: 'User',
      status: 'Active',
      lastLoginAt: new Date()
    });

    const { csrfToken } = await createSession(user, req, res);

    await Promise.all([
      logActivity({
        actor: user._id,
        actorRole: user.role,
        action: 'USER_REGISTERED',
        targetType: 'User',
        targetId: user.userId,
        summary: `${user.fullName} registered a new User account (${user.userId}).`
      }),
      Notification.create({
        recipient: user._id,
        title: 'Welcome to My Cricket Manager',
        message: `Your User account (${user.userId}) is active with read-only viewing access.`,
        category: 'Auth'
      })
    ]);

    res.status(201).json({
      user: sanitizeUser(user),
      csrfToken
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, identifier, username, password } = req.body;
    const rawLogin = String(identifier || username || email || '').trim();
    if (!rawLogin || !password) {
      return res.status(400).json({ message: 'Username/Email and password are required.' });
    }

    const user = await User.findOne({
      $or: [
        { email: rawLogin.toLowerCase() },
        { userId: rawLogin.toUpperCase() }
      ]
    })
      .select('+passwordHash')
      .populate('linkedPlayer', 'playerId fullName playingRole jerseyNumber battingStyle bowlingStyle')
      .populate('assignedTeams', 'teamId name logo location');

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.status === 'Suspended') {
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account is currently suspended. Contact an administrator.'
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const { csrfToken } = await createSession(user, req, res);

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'USER_LOGIN',
      targetType: 'User',
      targetId: user.userId,
      summary: `${user.fullName} logged in (${user.role}).`
    });

    res.json({
      user: sanitizeUser(user),
      csrfToken
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  try {
    if (req.sessionDoc) {
      req.sessionDoc.revokedAt = new Date();
      await req.sessionDoc.save();
    }
    if (req.user) {
      await logActivity({
        actor: req.user._id,
        actorRole: req.user.role,
        action: 'USER_LOGOUT',
        targetType: 'User',
        targetId: req.user.userId,
        summary: `${req.user.fullName} logged out.`
      });
    }
    clearSessionCookie(req, res);
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  res.json({
    user: sanitizeUser(req.user),
    csrfToken: req.sessionDoc.csrfToken
  });
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    const genericMessage =
      'If an account with that email exists, password reset instructions have been generated.';

    if (!user) {
      return res.json({ message: genericMessage });
    }

    const rawResetToken = crypto.randomBytes(24).toString('hex');
    user.resetTokenHash = sha256(rawResetToken);
    user.resetTokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.info(`[Auth] Password reset token generated for ${user.email}: ${rawResetToken}`);

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_REQUESTED',
      targetType: 'User',
      targetId: user.userId,
      summary: `Password reset requested for ${user.email}.`
    });

    const payload = { message: genericMessage };
    // In local development (when NODE_ENV !== 'production'), expose preview token for offline testing
    if (process.env.NODE_ENV !== 'production' && process.env.ALLOW_LOCAL_RESET_PREVIEW === 'true') {
      payload.devResetToken = rawResetToken;
    }
    res.json(payload);
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword, confirmNewPassword } = req.body;
    if (!token || !newPassword || !confirmNewPassword) {
      return res.status(400).json({ message: 'Reset token, new password, and confirmation are required.' });
    }
    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ message: 'New password and confirmation do not match.' });
    }

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const user = await User.findOne({
      resetTokenHash: sha256(token.trim()),
      resetTokenExpiresAt: { $gt: new Date() }
    }).select('+resetTokenHash +resetTokenExpiresAt');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired password reset token.' });
    }

    user.passwordHash = await hashPassword(newPassword);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    await user.save();

    // Revoke all active sessions for security
    await Session.updateMany(
      { user: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      targetType: 'User',
      targetId: user.userId,
      summary: `Password was reset for ${user.email}.`
    });

    res.json({ message: 'Password has been reset successfully. Please log in with your new password.' });
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body;
    if (!currentPassword || !newPassword || !confirmNewPassword) {
      return res.status(400).json({ message: 'Current password, new password, and confirmation are required.' });
    }
    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({ message: 'New password and confirmation do not match.' });
    }

    const passwordError = validatePasswordStrength(newPassword);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await verifyPassword(user.passwordHash, currentPassword);
    if (!valid) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    // Revoke all other sessions except the current one
    await Session.updateMany(
      { user: user._id, _id: { $ne: req.sessionDoc._id }, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'PASSWORD_CHANGED',
      targetType: 'User',
      targetId: user.userId,
      summary: `${user.fullName} changed their password.`
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};
