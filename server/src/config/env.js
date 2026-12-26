const DEFAULT_DEV_ORIGIN = 'http://localhost:5173';
const DEFAULT_DEV_SECRET = 'assetdesk-dev-only-session-secret-change-in-production';
const DEFAULT_SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000; // 8 hours
const SESSION_COOKIE_NAME = 'assetdesk.sid';

const isProduction = () => process.env.NODE_ENV === 'production';

/**
 * Validates required production security configuration so unsafe deployments fail closed.
 */
const validateProductionConfig = () => {
  if (!isProduction()) {
    return;
  }

  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.trim().length < 32) {
    throw new Error(
      'Production deployment requires SESSION_SECRET to be set (minimum 32 characters)'
    );
  }

  const clientUrl = process.env.CLIENT_URL;
  if (!clientUrl || clientUrl.trim() === '' || clientUrl.trim() === '*') {
    throw new Error('Production deployment requires an explicit CLIENT_URL origin');
  }
};

const getSessionSecret = () => {
  if (isProduction()) {
    validateProductionConfig();
    return process.env.SESSION_SECRET.trim();
  }
  return (process.env.SESSION_SECRET || DEFAULT_DEV_SECRET).trim();
};

const getClientOrigin = () => {
  if (isProduction()) {
    validateProductionConfig();
    return process.env.CLIENT_URL.trim();
  }
  return (process.env.CLIENT_URL || DEFAULT_DEV_ORIGIN).trim();
};

const getSessionMaxAgeMs = () => {
  const parsed = Number(process.env.SESSION_MAX_AGE_MS);
  if (Number.isFinite(parsed) && parsed >= 60 * 1000) {
    return parsed;
  }
  return DEFAULT_SESSION_MAX_AGE_MS;
};

/**
 * Returns environment-aware cookie settings for express-session and clearCookie.
 */
const getSessionCookieOptions = () => {
  const crossSite = process.env.CROSS_SITE_COOKIES === 'true';
  const secure = isProduction() || crossSite || process.env.COOKIE_SECURE === 'true';

  return {
    httpOnly: true,
    secure,
    sameSite: crossSite ? 'none' : 'lax',
    maxAge: getSessionMaxAgeMs(),
    path: '/',
  };
};

const getCorsOptions = () => ({
  origin: getClientOrigin(),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
});

module.exports = {
  SESSION_COOKIE_NAME,
  isProduction,
  validateProductionConfig,
  getSessionSecret,
  getClientOrigin,
  getSessionMaxAgeMs,
  getSessionCookieOptions,
  getCorsOptions,
};
