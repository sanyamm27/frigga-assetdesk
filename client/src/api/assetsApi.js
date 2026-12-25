import apiClient from './apiClient';

export const getAssets = async () => {
  const { data } = await apiClient.get('/assets');
  return data.data;
};

export const getAssetById = async (id) => {
  const { data } = await apiClient.get(`/assets/${id}`);
  return data.data;
};

export const createAsset = async (payload) => {
  const { data } = await apiClient.post('/assets', payload);
  return data.data;
};

export const updateAsset = async (id, payload) => {
  const { data } = await apiClient.put(`/assets/${id}`, payload);
  return data.data;
};

export const deleteAsset = async (id) => {
  const { data } = await apiClient.delete(`/assets/${id}`);
  return data;
};
