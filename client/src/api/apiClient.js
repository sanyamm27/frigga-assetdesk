import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const STATE_CHANGING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

let csrfToken = null;
let csrfPromise = null;
let unauthorizedHandler = null;

export const setCsrfToken = (token) => {
  csrfToken = token || null;
};

export const clearCsrfToken = () => {
  csrfToken = null;
  csrfPromise = null;
};

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

const apiClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const fetchFreshCsrfToken = async () => {
  if (!csrfPromise) {
    csrfPromise = axios
      .get(`${BASE_URL}/auth/csrf-token`, { withCredentials: true })
      .then((res) => {
        const token = res?.data?.data?.csrfToken || null;
        csrfToken = token;
        return token;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
};

apiClient.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (STATE_CHANGING_METHODS.has(method)) {
    const token = csrfToken || (await fetchFreshCsrfToken());
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    const nextToken = response?.data?.data?.csrfToken;
    if (nextToken) {
      csrfToken = nextToken;
    }
    return response;
  },
  (error) => {
    const status = error?.response?.status;
    const requestUrl = error?.config?.url || '';
    const isAuthCheck =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/me') ||
      requestUrl.includes('/auth/csrf-token');

    if (status === 401 && !isAuthCheck && unauthorizedHandler) {
      clearCsrfToken();
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  return error?.response?.data?.message || error?.message || fallback;
};

export default apiClient;
