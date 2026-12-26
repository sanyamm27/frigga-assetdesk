const mongoose = require('mongoose');
const User = require('../models/User');
const { createError } = require('../middleware/errorHandler');
const {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
} = require('../utils/passwordUtils');

/**
 * Returns a safe public representation of a User without passwordHash or internal fields.
 */
const toSafeUser = (user) => ({
  _id: user._id.toString ? user._id.toString() : user._id,
  displayName: user.displayName,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * Authenticates a user by email and password using a generic error on any failure.
 */
const authenticateUser = async ({ email, password }) => {
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    throw createError('Email and password are required', 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

  if (!user) {
    throw createError('Invalid email or password', 401);
  }

  const isPasswordValid = await verifyPassword(user.passwordHash, password);
  if (!isPasswordValid || !user.isActive) {
    throw createError('Invalid email or password', 401);
  }

  return user;
};

/**
 * Invalidates all other active sessions belonging to the user.
 */
const invalidateOtherUserSessions = async (userId, currentSessionId, sessionStore) => {
  const userIdStr = userId.toString();

  if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
    try {
      await mongoose.connection.db.collection('sessions').deleteMany({
        _id: { $ne: currentSessionId },
        'session.userId': userIdStr,
      });
    } catch {
      // Best-effort cleanup for MongoStore if sessions collection does not yet exist
    }
  }

  if (sessionStore && typeof sessionStore.all === 'function') {
    await new Promise((resolve) => {
      sessionStore.all((err, sessions) => {
        if (err || !sessions) {
          return resolve();
        }
        const entries = Object.entries(sessions);
        let pending = entries.length;
        if (pending === 0) {
          return resolve();
        }
        for (const [sid, sess] of entries) {
          if (sid !== currentSessionId && sess?.userId === userIdStr) {
            sessionStore.destroy(sid, () => {
              pending -= 1;
              if (pending === 0) resolve();
            });
          } else {
            pending -= 1;
            if (pending === 0) resolve();
          }
        }
      });
    });
  }
};

/**
 * Changes the authenticated user's password and invalidates all other active sessions.
 */
const changeUserPassword = async ({
  userId,
  currentPassword,
  newPassword,
  currentSessionId,
  sessionStore,
}) => {
  if (
    typeof currentPassword !== 'string' ||
    !currentPassword ||
    typeof newPassword !== 'string' ||
    !newPassword
  ) {
    throw createError('Current password and new password are required', 400);
  }

  validatePasswordStrength(newPassword);

  if (currentPassword === newPassword) {
    throw createError('New password must be different from current password', 400);
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !user.isActive) {
    throw createError('Session is invalid or account is disabled', 401);
  }

  const isCurrentValid = await verifyPassword(user.passwordHash, currentPassword);
  if (!isCurrentValid) {
    throw createError('Current password is incorrect', 401);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.sessionVersion = (user.sessionVersion ?? 0) + 1;
  await user.save();

  await invalidateOtherUserSessions(user._id, currentSessionId, sessionStore);

  return {
    user: toSafeUser(user),
    sessionVersion: user.sessionVersion,
  };
};

module.exports = {
  toSafeUser,
  authenticateUser,
  changeUserPassword,
};
