const argon2 = require('argon2');
const { createError } = require('../middleware/errorHandler');

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
};

/**
 * Validates plaintext password length and type before hashing.
 */
const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw createError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long`, 400);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw createError(`Password must be at most ${MAX_PASSWORD_LENGTH} characters long`, 400);
  }
};

/**
 * Hashes a plaintext password using Argon2id.
 */
const hashPassword = async (password) => {
  validatePasswordStrength(password);
  return argon2.hash(password, ARGON2_OPTIONS);
};

/**
 * Verifies a plaintext password against an Argon2id hash.
 */
const verifyPassword = async (passwordHash, plainPassword) => {
  if (typeof passwordHash !== 'string' || typeof plainPassword !== 'string' || !plainPassword) {
    return false;
  }
  try {
    return await argon2.verify(passwordHash, plainPassword);
  } catch {
    return false;
  }
};

module.exports = {
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_LENGTH,
  ARGON2_OPTIONS,
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
};
