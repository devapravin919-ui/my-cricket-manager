const argon2 = require('argon2');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

async function hashPassword(plainPassword) {
  return argon2.hash(String(plainPassword), {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1
  });
}

async function verifyPassword(passwordHash, plainPassword) {
  if (!passwordHash || !plainPassword) return false;
  try {
    return await argon2.verify(passwordHash, String(plainPassword));
  } catch {
    return false;
  }
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password cannot exceed 128 characters.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

function validateEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim().toLowerCase());
}

function validatePhone(phone) {
  return typeof phone === 'string' && PHONE_REGEX.test(phone.trim());
}

function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  delete obj.resetTokenHash;
  delete obj.resetTokenExpiresAt;
  delete obj.__v;
  return obj;
}

module.exports = {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  validateEmail,
  validatePhone,
  sanitizeUser
};
