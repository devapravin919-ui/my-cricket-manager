const crypto = require('crypto');
const Session = require('../models/Session');
const User = require('../models/User');
const { sanitizeUser } = require('../utils/password');

const SESSION_COOKIE_NAME = 'mcm_session';
const SESSION_TTL_MS =
  (Number(process.env.SESSION_TTL_HOURS) || 24 * 7) * 60 * 60 * 1000;

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function isSecureCookie(req) {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return (
    process.env.NODE_ENV === 'production' &&
    (req.secure || req.headers['x-forwarded-proto'] === 'https')
  );
}

function setSessionCookie(req, res, rawToken, expiresAt) {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(req),
    path: '/',
    expires: expiresAt
  });
}

function clearSessionCookie(req, res) {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureCookie(req),
    path: '/'
  });
}

async function createSession(user, req, res) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await Session.create({
    tokenHash: sha256(rawToken),
    user: user._id,
    csrfToken,
    userAgent: String(req.headers['user-agent'] || '').slice(0, 250),
    ipAddress: req.ip || '',
    expiresAt
  });

  setSessionCookie(req, res, rawToken, expiresAt);
  return { csrfToken, expiresAt };
}

async function resolveSessionFromRequest(req) {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const session = await Session.findOne({
    tokenHash: sha256(rawToken),
    revokedAt: null,
    expiresAt: { $gt: new Date() }
  });
  if (!session) return null;

  const user = await User.findById(session.user)
    .populate('linkedPlayer', 'playerId fullName playingRole jerseyNumber battingStyle bowlingStyle')
    .populate('assignedTeams', 'teamId name logo location');

  if (!user) {
    session.revokedAt = new Date();
    await session.save();
    return null;
  }

  return { session, user };
}

async function attachAuth(req, res, next) {
  try {
    const resolved = await resolveSessionFromRequest(req);
    if (resolved) {
      req.sessionDoc = resolved.session;
      req.user = resolved.user;
    }
    next();
  } catch (err) {
    next(err);
  }
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function requireAuth(req, res, next) {
  try {
    const resolved = await resolveSessionFromRequest(req);
    if (!resolved) {
      clearSessionCookie(req, res);
      return res.status(401).json({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required. Please log in.'
      });
    }

    const { session, user } = resolved;

    if (user.status === 'Suspended') {
      session.revokedAt = new Date();
      await session.save();
      clearSessionCookie(req, res);
      return res.status(403).json({
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended. Please contact an administrator.'
      });
    }

    if (MUTATING_METHODS.has(req.method)) {
      const csrfHeader = req.headers['x-csrf-token'];
      if (!csrfHeader || csrfHeader !== session.csrfToken) {
        return res.status(403).json({
          code: 'CSRF_INVALID',
          message: 'Invalid or missing CSRF security token. Please refresh and try again.'
        });
      }
    }

    req.sessionDoc = session;
    req.user = user;
    req.safeUser = sanitizeUser(user);
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = {
  SESSION_COOKIE_NAME,
  sha256,
  createSession,
  clearSessionCookie,
  attachAuth,
  requireAuth
};
