const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const session = require('express-session');

const app = require('../src/app');
const {
  validateProductionConfig,
  getSessionCookieOptions,
  getCorsOptions,
} = require('../src/config/env');
const { hashPassword, verifyPassword } = require('../src/utils/passwordUtils');
const { validateBootstrapInput, bootstrapAdmin } = require('../scripts/bootstrapAdmin');

describe('Auth Security & Configuration Unit Tests (No DB)', () => {
  describe('Argon2id password hashing and verification', () => {
    it('hashes passwords with Argon2id and verifies matching/non-matching inputs', async () => {
      const hash = await hashPassword('StrongPass#2026');
      assert.ok(hash.startsWith('$argon2id$'));
      assert.equal(await verifyPassword(hash, 'StrongPass#2026'), true);
      assert.equal(await verifyPassword(hash, 'WrongPassword'), false);
      assert.equal(await verifyPassword(hash, ''), false);
    });

    it('rejects weak passwords shorter than 8 characters', async () => {
      await assert.rejects(() => hashPassword('short'), /at least 8 characters/);
    });
  });

  describe('Cookie, CORS, and production config guardrails', () => {
    const savedEnv = { ...process.env };

    after(() => {
      process.env = { ...savedEnv };
    });

    it('sets HttpOnly, environment-aware Secure, and SameSite cookie options', () => {
      process.env.NODE_ENV = 'development';
      delete process.env.CROSS_SITE_COOKIES;
      delete process.env.COOKIE_SECURE;
      const devCookie = getSessionCookieOptions();
      assert.equal(devCookie.httpOnly, true);
      assert.equal(devCookie.secure, false);
      assert.equal(devCookie.sameSite, 'lax');

      process.env.NODE_ENV = 'production';
      const prodCookie = getSessionCookieOptions();
      assert.equal(prodCookie.httpOnly, true);
      assert.equal(prodCookie.secure, true);
      assert.equal(prodCookie.sameSite, 'lax');

      process.env.CROSS_SITE_COOKIES = 'true';
      const crossSiteCookie = getSessionCookieOptions();
      assert.equal(crossSiteCookie.httpOnly, true);
      assert.equal(crossSiteCookie.secure, true);
      assert.equal(crossSiteCookie.sameSite, 'none');
    });

    it('fails closed in production when SESSION_SECRET or CLIENT_URL is missing or unsafe', () => {
      process.env.NODE_ENV = 'production';
      process.env.SESSION_SECRET = 'too-short';
      process.env.CLIENT_URL = 'https://app.example.com';
      assert.throws(() => validateProductionConfig(), /SESSION_SECRET/);

      process.env.SESSION_SECRET = 'a'.repeat(32);
      process.env.CLIENT_URL = '*';
      assert.throws(() => validateProductionConfig(), /CLIENT_URL/);

      process.env.CLIENT_URL = 'https://app.example.com';
      assert.doesNotThrow(() => validateProductionConfig());

      const cors = getCorsOptions();
      assert.equal(cors.origin, 'https://app.example.com');
      assert.equal(cors.credentials, true);
    });
  });

  describe('Bootstrap script safety', () => {
    it('validates required bootstrap fields', () => {
      assert.throws(
        () => validateBootstrapInput({ displayName: '', email: 'a@b.com', password: 'Password123!' }),
        /BOOTSTRAP_ADMIN_NAME/
      );
      assert.throws(
        () => validateBootstrapInput({ displayName: 'Admin', email: 'bad', password: 'Password123!' }),
        /BOOTSTRAP_ADMIN_EMAIL/
      );
      assert.throws(
        () => validateBootstrapInput({ displayName: 'Admin', email: 'a@b.com', password: '' }),
        /BOOTSTRAP_ADMIN_PASSWORD/
      );
    });

    it('refuses to overwrite or create a second admin when one already exists', async () => {
      const mockExistingModel = {
        exists: async () => ({ _id: 'existing-admin-id' }),
        create: async () => {
          throw new Error('Should not be called');
        },
      };

      await assert.rejects(
        () =>
          bootstrapAdmin(
            {
              displayName: 'Admin',
              email: 'admin@example.com',
              password: 'StrongPassword#1',
            },
            { UserModel: mockExistingModel }
          ),
        /already exists/
      );
    });

    it('creates initial admin with Argon2id hash and never returns passwordHash', async () => {
      let createdDoc;
      const mockCleanModel = {
        exists: async () => null,
        create: async (doc) => {
          createdDoc = doc;
          return { _id: 'new-admin-id', ...doc };
        },
      };

      const result = await bootstrapAdmin(
        {
          displayName: 'Initial Admin',
          email: 'ADMIN@Example.com',
          password: 'StrongPassword#1',
        },
        { UserModel: mockCleanModel }
      );

      assert.equal(result.email, 'admin@example.com');
      assert.equal(result.role, 'admin');
      assert.equal(result.passwordHash, undefined);
      assert.ok(createdDoc.passwordHash.startsWith('$argon2id$'));
    });
  });

  describe('HTTP CSRF, public health, no public registration, and login rate limiting (MemoryStore)', () => {
    let server;
    let baseUrl;
    const prevMax = process.env.LOGIN_RATE_LIMIT_MAX;

    before(async () => {
      process.env.LOGIN_RATE_LIMIT_MAX = '4';
      const memApp = app.createApp({ sessionStore: new session.MemoryStore() });
      server = http.createServer(memApp);
      await new Promise((resolve) => server.listen(0, resolve));
      baseUrl = `http://127.0.0.1:${server.address().port}`;
    });

    after(async () => {
      if (prevMax === undefined) {
        delete process.env.LOGIN_RATE_LIMIT_MAX;
      } else {
        process.env.LOGIN_RATE_LIMIT_MAX = prevMax;
      }
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    it('keeps /api/health public with minimal operational fields', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.status, 'ok');
      assert.equal(body.service, 'AssetDesk API');
      assert.ok(body.timestamp);
    });

    it('rejects unauthenticated access to protected routes and has no public registration', async () => {
      const assetsRes = await fetch(`${baseUrl}/api/assets`);
      assert.equal(assetsRes.status, 401);

      const meRes = await fetch(`${baseUrl}/api/auth/me`);
      assert.equal(meRes.status, 401);

      const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.com', password: 'Password123!' }),
      });
      assert.equal(registerRes.status, 404);
    });

    it('rejects login without CSRF token and enforces login rate limiting', async () => {
      const noCsrf = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'x@y.com', password: 'Password123!' }),
      });
      assert.equal(noCsrf.status, 403);

      const csrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`);
      const cookie = csrfRes.headers.getSetCookie()[0].split(';')[0];
      const { data } = await csrfRes.json();

      for (let i = 0; i < 3; i += 1) {
        const res = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: cookie,
            'X-CSRF-Token': data.csrfToken,
          },
          body: JSON.stringify({}),
        });
        assert.equal(res.status, 400);
      }

      const limited = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookie,
          'X-CSRF-Token': data.csrfToken,
        },
        body: JSON.stringify({}),
      });
      assert.equal(limited.status, 429);
    });
  });
});
