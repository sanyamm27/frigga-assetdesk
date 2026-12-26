const User = require('../models/User');
const { SESSION_COOKIE_NAME, getSessionCookieOptions } = require('../config/env');
const { createError } = require('./errorHandler');

const clearSessionCookie = (res) => {
  const { maxAge: _maxAge, ...cookieOptions } = getSessionCookieOptions();
  res.clearCookie(SESSION_COOKIE_NAME, cookieOptions);
};

/**
 * Verifies an active server-side session and revalidates user existence,
 * active status, and current role from the database on every request.
 */
const requireAuth = async (req, res, next) => {
  try {
    if (!req.session || !req.session.userId) {
      return next(createError('Authentication required', 401));
    }

    const user = await User.findById(req.session.userId);
    const sessionVersionMatches =
      (req.session.sessionVersion ?? 0) === (user?.sessionVersion ?? 0);
    if (!user || !user.isActive || !sessionVersionMatches) {
      req.session.destroy(() => {
        clearSessionCookie(res);
        next(createError('Session is invalid or account is disabled', 401));
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Enforces role-based access control on authenticated requests.
 */
const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(createError('Authentication required', 401));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(createError('Insufficient permissions', 403));
  }

  return next();
};

module.exports = {
  clearSessionCookie,
  requireAuth,
  requireRole,
};
