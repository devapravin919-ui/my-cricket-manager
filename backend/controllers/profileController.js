const User = require('../models/User');
const Player = require('../models/Player');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const { getNextSequenceId } = require('../models/Counter');
const { computeAllStatistics } = require('../services/statsService');
const { sanitizeUser, validateEmail, validatePhone } = require('../utils/password');
const { logActivity, computeFieldChanges } = require('../utils/activityLogger');

exports.getMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('linkedPlayer')
      .populate('assignedTeams', 'teamId name logo location players')
      .lean();

    if (!user) {
      return res.status(404).json({ message: 'User profile not found.' });
    }

    let playerDetails = user.linkedPlayer || null;
    let playerStats = null;
    let playerTeams = [];

    if (playerDetails) {
      const [stats, teams] = await Promise.all([
        computeAllStatistics(null),
        Team.find({ players: playerDetails._id }).select('teamId name logo location').lean()
      ]);
      playerTeams = teams;
      const entry = stats.playerStatsMap.get(String(playerDetails._id));
      if (entry) {
        playerStats = {
          batting: entry.batting,
          bowling: entry.bowling,
          performances: entry.performances,
          manOfTheMatchCount: entry.manOfTheMatchCount
        };
      }
    }

    const [notifications, recentActivity] = await Promise.all([
      Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).limit(15).lean(),
      ActivityLog.find({ actor: req.user._id }).sort({ createdAt: -1 }).limit(15).lean()
    ]);

    res.json({
      user: sanitizeUser(user),
      playerProfile: playerDetails
        ? { ...playerDetails, teams: playerTeams, stats: playerStats }
        : null,
      notifications,
      recentActivity
    });
  } catch (err) {
    next(err);
  }
};

exports.updateMyProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const beforeUser = user.toObject();
    const {
      fullName,
      email,
      phoneNumber,
      profilePicture,
      coachInfo,
      managerInfo,
      playerDetails
    } = req.body;

    if (fullName !== undefined) {
      if (String(fullName).trim().length < 2) {
        return res.status(400).json({ message: 'Full name must be at least 2 characters.' });
      }
      user.fullName = String(fullName).trim();
    }

    if (email !== undefined && email.trim().toLowerCase() !== user.email) {
      if (!validateEmail(email)) {
        return res.status(400).json({ message: 'Please provide a valid email address.' });
      }
      const norm = email.trim().toLowerCase();
      const dup = await User.findOne({ email: norm, _id: { $ne: user._id } });
      if (dup) {
        return res.status(409).json({ message: 'Email address is already used by another account.' });
      }
      user.email = norm;
    }

    if (phoneNumber !== undefined) {
      if (!validatePhone(phoneNumber)) {
        return res.status(400).json({ message: 'Please provide a valid phone number.' });
      }
      user.phoneNumber = String(phoneNumber).trim();
    }

    if (profilePicture !== undefined) {
      user.profilePicture = profilePicture;
    }

    if (user.role === 'Coach' && coachInfo && typeof coachInfo === 'object') {
      user.coachInfo = {
        specialization: String(coachInfo.specialization || '').trim().slice(0, 120),
        experienceYears:
          coachInfo.experienceYears !== '' && coachInfo.experienceYears !== null && coachInfo.experienceYears !== undefined
            ? Number(coachInfo.experienceYears)
            : null,
        certifications: String(coachInfo.certifications || '').trim().slice(0, 200),
        bio: String(coachInfo.bio || '').trim().slice(0, 500)
      };
    }

    if (user.role === 'Team Manager' && managerInfo && typeof managerInfo === 'object') {
      user.managerInfo = {
        department: String(managerInfo.department || '').trim().slice(0, 120),
        responsibilities: String(managerInfo.responsibilities || '').trim().slice(0, 200),
        bio: String(managerInfo.bio || '').trim().slice(0, 500)
      };
    }

    // Update or create linked Player profile for Player users (or users with linkedPlayer)
    if (playerDetails && typeof playerDetails === 'object' && (user.role === 'Player' || user.linkedPlayer)) {
      let player = user.linkedPlayer ? await Player.findById(user.linkedPlayer) : null;

      const safeArea = String(playerDetails.area || player?.area || 'Local').trim();
      const safeAge = Number(playerDetails.age ?? player?.age ?? 20);
      const safeJersey = Number(playerDetails.jerseyNumber ?? player?.jerseyNumber ?? 1);
      const safeRole = playerDetails.playingRole || player?.playingRole || 'All-rounder';
      const safeBat = playerDetails.battingStyle || player?.battingStyle || 'Right-hand';
      const safeBowl = playerDetails.bowlingStyle || player?.bowlingStyle || 'None';

      if (!player) {
        const playerId = await getNextSequenceId('player', 'PLY', 4);
        player = await Player.create({
          playerId,
          fullName: user.fullName,
          profilePhoto: user.profilePicture || '',
          age: safeAge,
          mobileNumber: user.phoneNumber,
          area: safeArea,
          playingRole: safeRole,
          battingStyle: safeBat,
          bowlingStyle: safeBowl,
          jerseyNumber: safeJersey,
          dateOfBirth: playerDetails.dateOfBirth ? new Date(playerDetails.dateOfBirth) : null,
          gender: playerDetails.gender || '',
          notes: String(playerDetails.notes || '').trim(),
          user: user._id,
          createdBy: user._id
        });
        user.linkedPlayer = player._id;
      } else {
        player.fullName = user.fullName;
        player.profilePhoto = user.profilePicture || player.profilePhoto;
        player.mobileNumber = user.phoneNumber;
        player.age = safeAge;
        player.area = safeArea;
        player.playingRole = safeRole;
        player.battingStyle = safeBat;
        player.bowlingStyle = safeBowl;
        player.jerseyNumber = safeJersey;
        if (playerDetails.dateOfBirth !== undefined) {
          player.dateOfBirth = playerDetails.dateOfBirth ? new Date(playerDetails.dateOfBirth) : null;
        }
        if (playerDetails.gender !== undefined) player.gender = playerDetails.gender;
        if (playerDetails.notes !== undefined) player.notes = String(playerDetails.notes).trim();
        await player.save();
      }
    } else if (user.linkedPlayer) {
      // Keep linked player's synced common info fresh
      await Player.findByIdAndUpdate(user.linkedPlayer, {
        $set: {
          fullName: user.fullName,
          mobileNumber: user.phoneNumber,
          profilePhoto: user.profilePicture
        }
      });
    }

    await user.save();

    const userDiff = computeFieldChanges(beforeUser, user.toObject(), ['fullName', 'email', 'phoneNumber']);

    await logActivity({
      actor: user._id,
      actorRole: user.role,
      action: 'PROFILE_UPDATED',
      targetType: 'User',
      targetId: user.userId,
      summary: `Updated personal profile (${user.userId})`,
      changes: userDiff.changes,
      details: userDiff.details || 'Updated profile photo or role details'
    });

    // Return refreshed profile
    return exports.getMyProfile(req, res, next);
  } catch (err) {
    next(err);
  }
};

exports.markNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true } }
    );
    res.json({ message: 'Notifications marked as read.' });
  } catch (err) {
    next(err);
  }
};
