const User = require('../models/User');
const Session = require('../models/Session');
const Player = require('../models/Player');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const { getNextSequenceId } = require('../models/Counter');
const {
  hashPassword,
  validatePasswordStrength,
  validateEmail,
  validatePhone,
  sanitizeUser
} = require('../utils/password');
const { logActivity } = require('../utils/activityLogger');
const { USER_ROLES, ACCOUNT_STATUSES } = require('../models/User');

exports.getUsers = async (req, res, next) => {
  try {
    const { search = '', role = 'All', status = 'All' } = req.query;
    const query = {};

    if (role && role !== 'All') {
      query.role = role;
    }
    if (status && status !== 'All') {
      query.status = status;
    }
    if (search.trim()) {
      const s = search.trim();
      query.$or = [
        { fullName: { $regex: s, $options: 'i' } },
        { email: { $regex: s, $options: 'i' } },
        { userId: { $regex: s, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .populate('linkedPlayer', 'playerId fullName playingRole jerseyNumber')
      .populate('assignedTeams', 'teamId name location')
      .sort({ createdAt: -1 })
      .lean();

    res.json(users.map(sanitizeUser));
  } catch (err) {
    next(err);
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('linkedPlayer')
      .populate('assignedTeams', 'teamId name location')
      .lean();

    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json(sanitizeUser(user));
  } catch (err) {
    next(err);
  }
};

exports.createUser = async (req, res, next) => {
  try {
    const {
      fullName,
      email,
      phoneNumber,
      password,
      role = 'User',
      status = 'Active',
      assignedTeams = [],
      linkedPlayer = null
    } = req.body;

    if (!fullName || !email || !phoneNumber || !password) {
      return res.status(400).json({ message: 'Full name, email, phone number, and password are required.' });
    }
    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Invalid email address.' });
    }
    if (!validatePhone(phoneNumber)) {
      return res.status(400).json({ message: 'Invalid phone number.' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) return res.status(400).json({ message: pwErr });

    if (!USER_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid user role. Allowed roles: Admin, User.' });
    }
    if (!ACCOUNT_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid account status.' });
    }

    const normEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normEmail });
    if (existing) {
      return res.status(409).json({ message: 'Email address is already registered.' });
    }

    const userId = await getNextSequenceId('user', 'USR', 4);
    const passwordHash = await hashPassword(password);

    const user = await User.create({
      userId,
      fullName: fullName.trim(),
      email: normEmail,
      phoneNumber: phoneNumber.trim(),
      passwordHash,
      role,
      status,
      assignedTeams: Array.isArray(assignedTeams) ? assignedTeams : [],
      linkedPlayer: linkedPlayer || null,
      createdBy: req.user._id
    });

    if (linkedPlayer) {
      await Player.findByIdAndUpdate(linkedPlayer, { $set: { user: user._id } });
    }

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'USER_CREATED',
      targetType: 'User',
      targetId: user.userId,
      summary: `${req.user.fullName} created user ${user.fullName} (${user.role}).`
    });

    const populated = await User.findById(user._id)
      .populate('linkedPlayer', 'playerId fullName playingRole')
      .populate('assignedTeams', 'teamId name location');

    res.status(201).json(sanitizeUser(populated));
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'User not found.' });

    const {
      fullName,
      email,
      phoneNumber,
      role,
      status,
      assignedTeams,
      linkedPlayer,
      newPassword
    } = req.body;

    if (fullName !== undefined) target.fullName = String(fullName).trim();
    if (phoneNumber !== undefined) {
      if (!validatePhone(phoneNumber)) return res.status(400).json({ message: 'Invalid phone number.' });
      target.phoneNumber = String(phoneNumber).trim();
    }
    if (email !== undefined && email.trim().toLowerCase() !== target.email) {
      if (!validateEmail(email)) return res.status(400).json({ message: 'Invalid email address.' });
      const norm = email.trim().toLowerCase();
      const dup = await User.findOne({ email: norm, _id: { $ne: target._id } });
      if (dup) return res.status(409).json({ message: 'Email already in use.' });
      target.email = norm;
    }

    if (role !== undefined && role !== target.role) {
      if (!USER_ROLES.includes(role)) {
        return res.status(400).json({ message: 'Invalid role. Allowed roles: Admin, User.' });
      }
      if (target.role === 'Admin' && role !== 'Admin') {
        const adminCount = await User.countDocuments({ role: 'Admin', status: 'Active' });
        if (adminCount <= 1) {
          return res.status(400).json({ message: 'Cannot demote the only active Admin.' });
        }
      }
      target.role = role;
      await Notification.create({
        recipient: target._id,
        title: 'Role Updated',
        message: `Your account role has been updated to ${role}.`,
        category: 'Role'
      });
    }

    let shouldRevokeSessions = false;
    if (status !== undefined && status !== target.status) {
      if (!ACCOUNT_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status.' });
      if (String(target._id) === String(req.user._id) && status === 'Suspended') {
        return res.status(400).json({ message: 'You cannot suspend your own account.' });
      }
      target.status = status;
      if (status === 'Suspended') shouldRevokeSessions = true;
    }

    if (assignedTeams !== undefined) {
      target.assignedTeams = Array.isArray(assignedTeams) ? assignedTeams : [];
    }

    if (linkedPlayer !== undefined) {
      if (target.linkedPlayer && String(target.linkedPlayer) !== String(linkedPlayer || '')) {
        await Player.findByIdAndUpdate(target.linkedPlayer, { $set: { user: null } });
      }
      target.linkedPlayer = linkedPlayer || null;
      if (linkedPlayer) {
        await Player.findByIdAndUpdate(linkedPlayer, { $set: { user: target._id } });
      }
    }

    if (newPassword && String(newPassword).trim()) {
      const pwErr = validatePasswordStrength(newPassword);
      if (pwErr) return res.status(400).json({ message: pwErr });
      target.passwordHash = await hashPassword(newPassword);
      shouldRevokeSessions = true;
    }

    await target.save();

    if (shouldRevokeSessions) {
      await Session.updateMany(
        { user: target._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'USER_UPDATED',
      targetType: 'User',
      targetId: target.userId,
      summary: `${req.user.fullName} updated user ${target.fullName} (${target.role}, ${target.status}).`
    });

    const populated = await User.findById(target._id)
      .populate('linkedPlayer', 'playerId fullName playingRole')
      .populate('assignedTeams', 'teamId name location');

    res.json(sanitizeUser(populated));
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: 'User not found.' });

    if (String(target._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own account.' });
    }
    if (target.role === 'Admin') {
      const adminCount = await User.countDocuments({ role: 'Admin', status: 'Active' });
      if (adminCount <= 1) {
        return res.status(400).json({ message: 'Cannot delete the only active Admin.' });
      }
    }

    await Promise.all([
      Session.deleteMany({ user: target._id }),
      Notification.deleteMany({ recipient: target._id }),
      Team.updateMany({}, { $pull: { coaches: target._id, managers: target._id } }),
      Player.updateMany({ user: target._id }, { $set: { user: null } }),
      target.deleteOne()
    ]);

    await logActivity({
      actor: req.user._id,
      actorRole: req.user.role,
      action: 'USER_DELETED',
      targetType: 'User',
      targetId: target.userId,
      summary: `${req.user.fullName} deleted user ${target.fullName} (${target.userId}).`
    });

    res.json({ message: 'User deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
