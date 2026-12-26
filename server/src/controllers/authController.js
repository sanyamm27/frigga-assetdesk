const authService = require('../services/authService');
const { ensureCsrfToken } = require('../middleware/csrfMiddleware');
const { clearSessionCookie } = require('../middleware/authMiddleware');

const regenerateSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      resolve();
    });
  });

const saveSession = (req) =>
  new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) return reject(err);
      resolve();
    });
  });

const destroySession = (req) =>
  new Promise((resolve, reject) => {
    req.session.destroy((err) => {
      if (err) return reject(err);
      resolve();
    });
  });

const getCsrfToken = async (req, res, next) => {
  try {
    const csrfToken = ensureCsrfToken(req);
    await saveSession(req);
    res.status(200).json({
      success: true,
      data: { csrfToken },
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = await authService.authenticateUser({ email, password });

    await regenerateSession(req);
    req.session.userId = user._id.toString();
    req.session.sessionVersion = user.sessionVersion ?? 0;
    const csrfToken = ensureCsrfToken(req);
    await saveSession(req);

    res.status(200).json({
      success: true,
      data: {
        user: authService.toSafeUser(user),
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

const me = async (req, res, next) => {
  try {
    const csrfToken = ensureCsrfToken(req);
    res.status(200).json({
      success: true,
      data: {
        user: authService.toSafeUser(req.user),
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    await destroySession(req);
    clearSessionCookie(res);
    res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const { user: safeUser, sessionVersion } = await authService.changeUserPassword({
      userId: req.user._id,
      currentPassword,
      newPassword,
      currentSessionId: req.sessionID,
      sessionStore: req.sessionStore,
    });

    await regenerateSession(req);
    req.session.userId = safeUser._id;
    req.session.sessionVersion = sessionVersion;
    const csrfToken = ensureCsrfToken(req);
    await saveSession(req);

    res.status(200).json({
      success: true,
      message: 'Password changed successfully',
      data: {
        user: safeUser,
        csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCsrfToken,
  login,
  me,
  logout,
  changePassword,
};
