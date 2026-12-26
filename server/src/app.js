const express = require('express');
const cors = require('cors');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const mongoose = require('mongoose');
const {
  SESSION_COOKIE_NAME,
  isProduction,
  validateProductionConfig,
  getSessionSecret,
  getSessionMaxAgeMs,
  getSessionCookieOptions,
  getCorsOptions,
} = require('./config/env');
const healthRoutes = require('./routes/healthRoutes');
const createAuthRouter = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const assetRoutes = require('./routes/assetRoutes');
const memberRoutes = require('./routes/memberRoutes');
const loanRoutes = require('./routes/loanRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

class LazyMongoStore extends session.Store {
  constructor(ttlSeconds) {
    super();
    this.ttlSeconds = ttlSeconds;
    this.store = null;
  }

  getStore() {
    if (!this.store) {
      if (mongoose.connection.readyState !== 1) {
        throw new Error('MongoDB must be connected before handling sessions');
      }
      this.store = MongoStore.create({
        client: mongoose.connection.getClient(),
        collectionName: 'sessions',
        ttl: this.ttlSeconds,
        autoRemove: 'native',
        stringify: false,
      });
    }
    return this.store;
  }

  get(sid, cb) {
    try {
      return this.getStore().get(sid, cb);
    } catch (err) {
      return cb(err);
    }
  }

  set(sid, sess, cb) {
    try {
      return this.getStore().set(sid, sess, cb);
    } catch (err) {
      return cb(err);
    }
  }

  destroy(sid, cb) {
    try {
      return this.getStore().destroy(sid, cb);
    } catch (err) {
      return cb(err);
    }
  }

  touch(sid, sess, cb) {
    try {
      return this.getStore().touch(sid, sess, cb);
    } catch (err) {
      return cb(err);
    }
  }
}

const createDefaultSessionStore = () =>
  new LazyMongoStore(Math.floor(getSessionMaxAgeMs() / 1000));

const createApp = (options = {}) => {
  validateProductionConfig();

  const app = express();

  if (isProduction()) {
    app.set('trust proxy', 1);
  }

  // Middleware
  app.use(cors(getCorsOptions()));
  app.use(express.json());
  app.use(
    session({
      name: SESSION_COOKIE_NAME,
      secret: getSessionSecret(),
      resave: false,
      saveUninitialized: false,
      store: options.sessionStore || createDefaultSessionStore(),
      cookie: getSessionCookieOptions(),
    })
  );

  // Routes
  app.use('/api', healthRoutes);
  app.use('/api/auth', createAuthRouter());
  app.use('/api/users', userRoutes);
  app.use('/api/assets', assetRoutes);
  app.use('/api/members', memberRoutes);
  app.use('/api/loans', loanRoutes);

  // Error Handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
};

const app = createApp();
app.createApp = createApp;

module.exports = app;
