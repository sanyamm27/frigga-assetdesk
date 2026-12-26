import apiClient, { clearCsrfToken, setCsrfToken } from './apiClient';

export const fetchCurrentUser = async () => {
  const response = await apiClient.get('/auth/me');
  if (response.data?.data?.csrfToken) {
    setCsrfToken(response.data.data.csrfToken);
  }
  return response.data.data.user;
};

export const loginUser = async ({ email, password }) => {
  const response = await apiClient.post('/auth/login', { email, password });
  if (response.data?.data?.csrfToken) {
    setCsrfToken(response.data.data.csrfToken);
  }
  return response.data.data.user;
};

export const logoutUser = async () => {
  try {
    await apiClient.post('/auth/logout');
  } finally {
    clearCsrfToken();
  }
};

export const changePassword = async ({ currentPassword, newPassword }) => {
  const response = await apiClient.post('/auth/change-password', {
    currentPassword,
    newPassword,
  });
  if (response.data?.data?.csrfToken) {
    setCsrfToken(response.data.data.csrfToken);
  }
  return response.data;
};
