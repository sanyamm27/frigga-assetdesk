const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireCsrf } = require('../middleware/csrfMiddleware');

const createLoginRateLimiter = () => {
  const maxAttempts = Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10;
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many login attempts. Please try again later.',
    },
  });
};

const createAuthRouter = () => {
  const router = express.Router();
  const loginLimiter = createLoginRateLimiter();

  router.get('/csrf-token', authController.getCsrfToken);
  router.post('/login', loginLimiter, requireCsrf, authController.login);
  router.get('/me', requireAuth, authController.me);
  router.post('/logout', requireAuth, requireCsrf, authController.logout);
  router.post('/change-password', requireAuth, requireCsrf, authController.changePassword);

  return router;
};

module.exports = createAuthRouter;
