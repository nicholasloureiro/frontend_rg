import api from "./api";

const BASE = "/api/v1/contracts/";

export const getCurrentContract = async ({ signal } = {}) => {
  const response = await api.get(`${BASE}current/`, { signal });
  return response.data;
};

export const listContractVersions = async ({ signal } = {}) => {
  const response = await api.get(BASE, { signal });
  return response.data;
};

export const getContract = async (id, { signal } = {}) => {
  const response = await api.get(`${BASE}${id}/`, { signal });
  return response.data;
};

export const createContractVersion = async (payload) => {
  const response = await api.post(BASE, payload);
  return response.data;
};
