import api from "./api";

const BASE = "/api/v1/vouchers/";

// Filters map 1:1 to the backend's query params; empty values are dropped so
// the server applies its own defaults.
const toParams = (filters = {}) => {
  const params = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== "" && value !== null && value !== undefined && value !== false) params[key] = value;
  }
  return params;
};

export const listVouchers = async (filters, { signal } = {}) => {
  const response = await api.get(BASE, { params: toParams(filters), signal });
  return response.data;
};

export const createVoucher = async (payload) => {
  const response = await api.post(BASE, payload);
  return response.data;
};

export const updateVoucher = async (id, patch) => {
  const response = await api.patch(`${BASE}${id}/`, patch);
  return response.data;
};

export const voidVoucher = (id) => updateVoucher(id, { status: "CANCELADO" });

// The payment step lists only this client's vouchers (balance and expiry
// included), so it doesn't page through the admin list.
export const listClientVouchers = async (personId) => {
  const response = await api.get(`${BASE}client/${personId}/`);
  const data = response.data;
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
};
