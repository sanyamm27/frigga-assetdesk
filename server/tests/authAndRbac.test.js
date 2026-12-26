const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectTestDatabase } = require('./helpers/testDatabase');
const { createAuthenticatedClient, extractCookie } = require('./helpers/testAuth');
const User = require('../src/models/User');
const Asset = require('../src/models/Asset');
const Member = require('../src/models/Member');
const { hashPassword } = require('../src/utils/passwordUtils');

describe('Authentication & Role-Based Authorization Integration Tests', () => {
  let server;
  let baseUrl;
  const runId = Date.now();
  const createdUserIds = [];
  const createdAssetIds = [];
  const createdMemberIds = [];

  before(async () => {
    await connectTestDatabase();
    await User.init();
    await Asset.init();
    await Member.init();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (createdAssetIds.length > 0) {
      await Asset.deleteMany({ _id: { $in: createdAssetIds } });
    }
    if (createdMemberIds.length > 0) {
      await Member.deleteMany({ _id: { $in: createdMemberIds } });
    }
    if (createdUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('regenerates session ID on login, never exposes passwordHash, and invalidates session on logout', async () => {
    const password = 'AdminPass#2026';
    const email = `auth.admin.${runId}@example.com`;
    const user = await User.create({
      displayName: 'Auth Admin',
      email,
      passwordHash: await hashPassword(password),
      role: 'admin',
      isActive: true,
    });
    createdUserIds.push(user._id);

    const csrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`);
    const preLoginCookie = extractCookie(csrfRes);
    const csrfBody = await csrfRes.json();

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: preLoginCookie,
        'X-CSRF-Token': csrfBody.data.csrfToken,
      },
      body: JSON.stringify({ email, password }),
    });
    const postLoginCookie = extractCookie(loginRes);
    const loginBody = await loginRes.json();

    assert.equal(loginRes.status, 200);
    assert.equal(loginBody.success, true);
    assert.equal(loginBody.data.user.email, email);
    assert.equal(loginBody.data.user.passwordHash, undefined);
    assert.notEqual(postLoginCookie, preLoginCookie);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: postLoginCookie },
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meBody.data.user.passwordHash, undefined);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: {
        Cookie: postLoginCookie,
        'X-CSRF-Token': loginBody.data.csrfToken,
      },
    });
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: postLoginCookie },
    });
    assert.equal(afterLogoutMe.status, 401);
  });

  it('rejects invalid credentials, disabled users, and invalid session cookies', async () => {
    const disabled = await User.create({
      displayName: 'Disabled User',
      email: `disabled.${runId}@example.com`,
      passwordHash: await hashPassword('Disabled#2026'),
      role: 'operator',
      isActive: false,
    });
    createdUserIds.push(disabled._id);

    const csrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`);
    const cookie = extractCookie(csrfRes);
    const { data } = await csrfRes.json();

    const wrongPass = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': data.csrfToken,
      },
      body: JSON.stringify({ email: disabled.email, password: 'WrongPassword' }),
    });
    assert.equal(wrongPass.status, 401);

    const disabledLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-CSRF-Token': data.csrfToken,
      },
      body: JSON.stringify({ email: disabled.email, password: 'Disabled#2026' }),
    });
    assert.equal(disabledLogin.status, 401);
    assert.equal((await disabledLogin.json()).message, 'Invalid email or password');

    const badCookieRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: 'assetdesk.sid=s%3Ainvalid-session-id.badsignature' },
    });
    assert.equal(badCookieRes.status, 401);
  });

  it('enforces RBAC: operator cannot manage users/master data and sees minimized member fields', async () => {
    const operatorClient = await createAuthenticatedClient(baseUrl, {
      displayName: 'Ops User',
      email: `ops.${runId}@example.com`,
      password: 'OperatorPass#2026',
      role: 'operator',
      createdUserIds,
    });

    const testAsset = await Asset.create({
      name: 'RBAC Asset',
      assetTag: `RBAC-AST-${runId}`,
      category: 'Laptop',
      status: 'Available',
    });
    createdAssetIds.push(testAsset._id);

    const testMember = await Member.create({
      name: 'RBAC Member',
      email: `rbac.member.${runId}@example.com`,
      employeeId: `RBAC-EMP-${runId}`,
      department: 'IT',
      isActive: true,
    });
    createdMemberIds.push(testMember._id);

    assert.equal((await operatorClient.request('/api/users')).status, 403);
    assert.equal(
      (
        await operatorClient.request('/api/users', {
          method: 'POST',
          body: JSON.stringify({
            displayName: 'Blocked User',
            email: `blk.user.${runId}@example.com`,
            password: 'BlockedPass#2026',
            role: 'operator',
          }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request(`/api/users/${operatorClient.user._id}`, {
          method: 'PATCH',
          body: JSON.stringify({ role: 'admin' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request('/api/assets', {
          method: 'POST',
          body: JSON.stringify({
            name: 'Blocked Laptop',
            assetTag: `BLK-${runId}`,
            category: 'Laptop',
          }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request(`/api/assets/${testAsset._id}`, {
          method: 'PUT',
          body: JSON.stringify({ condition: 'Fair' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request(`/api/assets/${testAsset._id}`, {
          method: 'DELETE',
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request('/api/members', {
          method: 'POST',
          body: JSON.stringify({
            name: 'Blocked Member',
            email: `blk.${runId}@example.com`,
            employeeId: `BLK-M-${runId}`,
            department: 'HR',
          }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request(`/api/members/${testMember._id}`, {
          method: 'PUT',
          body: JSON.stringify({ department: 'Finance' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await operatorClient.request(`/api/members/${testMember._id}/deactivate`, {
          method: 'PATCH',
        })
      ).status,
      403
    );

    const membersRes = await operatorClient.request('/api/members');
    assert.equal(membersRes.status, 200);
    const found = membersRes.body.data.find((m) => m._id === testMember._id.toString());
    assert.ok(found);
    assert.equal(found.email, undefined);
  });

  it('revokes active sessions when disabled or password changed, and protects last active admin', async () => {
    const adminClient = await createAuthenticatedClient(baseUrl, {
      displayName: 'Super Admin',
      email: `super.${runId}@example.com`,
      password: 'SuperAdmin#2026',
      role: 'admin',
      createdUserIds,
    });

    const operatorClient = await createAuthenticatedClient(baseUrl, {
      displayName: 'Session Ops',
      email: `sess.ops.${runId}@example.com`,
      password: 'SessionOps#2026',
      role: 'operator',
      createdUserIds,
    });

    // Admin disables operator -> operator's existing session immediately fails
    const disableRes = await adminClient.request(`/api/users/${operatorClient.user._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(disableRes.status, 200);
    assert.equal((await operatorClient.request('/api/auth/me')).status, 401);

    // Another active user's session should remain unaffected when admin changes password
    const otherUserClient = await createAuthenticatedClient(baseUrl, {
      displayName: 'Unaffected Ops',
      email: `unaffected.ops.${runId}@example.com`,
      password: 'Unaffected#2026',
      role: 'operator',
      createdUserIds,
    });

    // Change password invalidates other active sessions for the same user,
    // while retaining and regenerating the current session
    const secondAdminSession = await fetch(`${baseUrl}/api/auth/csrf-token`);
    const secondCookie = extractCookie(secondAdminSession);
    const secondCsrf = (await secondAdminSession.json()).data.csrfToken;
    const secondLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: secondCookie,
        'X-CSRF-Token': secondCsrf,
      },
      body: JSON.stringify({
        email: adminClient.user.email,
        password: 'SuperAdmin#2026',
      }),
    });
    const secondSessionCookie = extractCookie(secondLogin);
    const preChangeCookie = adminClient.getCookie();

    const changeRes = await adminClient.request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: 'SuperAdmin#2026',
        newPassword: 'NewSuperAdmin#2026',
      }),
    });
    assert.equal(changeRes.status, 200);
    assert.equal(changeRes.body.data.user.sessionVersion, undefined);

    const postChangeCookie = adminClient.getCookie();
    assert.notEqual(postChangeCookie, preChangeCookie);

    const currentAfterChange = await adminClient.request('/api/auth/me');
    assert.equal(currentAfterChange.status, 200);
    assert.equal(currentAfterChange.body.data.user._id, adminClient.user._id.toString());

    const secondAfterChange = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: secondSessionCookie },
    });
    assert.equal(secondAfterChange.status, 401);

    const otherUserAfterChange = await otherUserClient.request('/api/auth/me');
    assert.equal(otherUserAfterChange.status, 200);

    // Ensure last active admin cannot be disabled or demoted
    const activeAdmins = await User.find({ role: 'admin', isActive: true });
    if (activeAdmins.length === 1) {
      const selfDemote = await adminClient.request(`/api/users/${adminClient.user._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: 'operator' }),
      });
      assert.equal(selfDemote.status, 409);

      const selfDisable = await adminClient.request(`/api/users/${adminClient.user._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: false }),
      });
      assert.equal(selfDisable.status, 409);
    }
  });
});
