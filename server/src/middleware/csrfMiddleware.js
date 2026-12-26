const crypto = require('crypto');
const { createError } = require('./errorHandler');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Ensures the current session has a cryptographically random CSRF token.
 */
const ensureCsrfToken = (req) => {
  if (!req.session) {
    throw createError('Session is not initialized', 500);
  }
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  return req.session.csrfToken;
};

/**
 * Validates the X-CSRF-Token header against the session-bound CSRF token
 * on all state-changing HTTP methods.
 */
const requireCsrf = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const headerToken = req.get('x-csrf-token');
  const sessionToken = req.session?.csrfToken;

  if (
    typeof headerToken !== 'string' ||
    typeof sessionToken !== 'string' ||
    !headerToken ||
    !sessionToken
  ) {
    return next(createError('Invalid or missing CSRF token', 403));
  }

  const headerBuf = Buffer.from(headerToken, 'utf8');
  const sessionBuf = Buffer.from(sessionToken, 'utf8');

  if (headerBuf.length !== sessionBuf.length || !crypto.timingSafeEqual(headerBuf, sessionBuf)) {
    return next(createError('Invalid or missing CSRF token', 403));
  }

  return next();
};

module.exports = {
  ensureCsrfToken,
  requireCsrf,
};
