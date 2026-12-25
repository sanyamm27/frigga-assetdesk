import apiClient from './apiClient';

export const getMembers = async () => {
  const { data } = await apiClient.get('/members');
  return data.data;
};

export const getMemberById = async (id) => {
  const { data } = await apiClient.get(`/members/${id}`);
  return data.data;
};

export const createMember = async (payload) => {
  const { data } = await apiClient.post('/members', payload);
  return data.data;
};

export const updateMember = async (id, payload) => {
  const { data } = await apiClient.put(`/members/${id}`, payload);
  return data.data;
};

export const deactivateMember = async (id) => {
  const { data } = await apiClient.patch(`/members/${id}/deactivate`);
  return data.data;
};
