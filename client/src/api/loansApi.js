import apiClient from './apiClient';

export const getLoans = async (params = {}) => {
  const { data } = await apiClient.get('/loans', { params });
  return data.data;
};

export const getActiveLoans = async () => {
  const { data } = await apiClient.get('/loans/active');
  return data.data;
};

export const getOverdueLoans = async () => {
  const { data } = await apiClient.get('/loans/overdue');
  return data.data;
};

export const getDueSoonLoans = async (days = 3) => {
  const { data } = await apiClient.get('/loans/due-soon', { params: { days } });
  return data.data;
};

export const getLoanById = async (id) => {
  const { data } = await apiClient.get(`/loans/${id}`);
  return data.data;
};

export const issueLoan = async (payload) => {
  const { data } = await apiClient.post('/loans', payload);
  return data.data;
};

export const returnLoan = async (id) => {
  const { data } = await apiClient.patch(`/loans/${id}/return`);
  return data.data;
};
