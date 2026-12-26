const User = require('../../src/models/User');
const { hashPassword } = require('../../src/utils/passwordUtils');

const extractCookie = (response, existingCookie = '') => {
  const setCookies = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
  if (setCookies.length === 0) {
    return existingCookie;
  }
  const latest = setCookies[setCookies.length - 1].split(';')[0];
  return latest || existingCookie;
};

/**
 * Creates a tracked test user, logs in via CSRF + session cookie,
 * and returns an authenticated request helper.
 */
const createAuthenticatedClient = async (
  baseUrl,
  { displayName, email, password, role = 'admin', createdUserIds }
) => {
  const passwordHash = await hashPassword(password);
  const user = await User.create({
    displayName,
    email,
    passwordHash,
    role,
    isActive: true,
  });

  if (Array.isArray(createdUserIds)) {
    createdUserIds.push(user._id);
  }

  let cookie = '';
  let csrfToken = '';

  const csrfRes = await fetch(`${baseUrl}/api/auth/csrf-token`);
  cookie = extractCookie(csrfRes, cookie);
  const csrfBody = await csrfRes.json();
  csrfToken = csrfBody?.data?.csrfToken || '';

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    body: JSON.stringify({ email, password }),
  });
  cookie = extractCookie(loginRes, cookie);
  const loginBody = await loginRes.json();
  if (loginRes.status !== 200) {
    throw new Error(`Test login failed with status ${loginRes.status}`);
  }
  csrfToken = loginBody?.data?.csrfToken || csrfToken;

  const request = async (endpoint, options = {}) => {
    const method = (options.method || 'GET').toUpperCase();
    const needsCsrf = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
    const response = await fetch(`${baseUrl}${endpoint}`, {
      ...options,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(needsCsrf && csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        ...(options.headers || {}),
      },
    });
    cookie = extractCookie(response, cookie);
    const body = await response.json();
    if (body?.data?.csrfToken) {
      csrfToken = body.data.csrfToken;
    }
    return { status: response.status, body, headers: response.headers };
  };

  return { user, request, getCookie: () => cookie, getCsrfToken: () => csrfToken };
};

module.exports = {
  extractCookie,
  createAuthenticatedClient,
};
