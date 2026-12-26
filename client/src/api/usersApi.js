import apiClient from './apiClient';

export const getUsers = async () => {
  const response = await apiClient.get('/users');
  return response.data.data;
};

export const createUser = async (payload) => {
  const response = await apiClient.post('/users', payload);
  return response.data.data;
};

export const updateUser = async (id, payload) => {
  const response = await apiClient.patch(`/users/${id}`, payload);
  return response.data.data;
};
