import api from "./api";

const BASE = "/api/v1/complaints/";

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined));

export const listComplaints = async (filters, { signal } = {}) => {
  const response = await api.get(BASE, { params: clean(filters), signal });
  return response.data;
};

export const createComplaint = async (payload) => {
  const response = await api.post(BASE, payload);
  return response.data;
};

export const updateComplaint = async (id, payload) => {
  const response = await api.patch(`${BASE}${id}/`, payload);
  return response.data;
};

export const deleteComplaint = async (id) => {
  const response = await api.delete(`${BASE}${id}/`);
  return response.data;
};

export const getComplaintSummary = async (filters, { signal } = {}) => {
  const response = await api.get(`${BASE}summary/`, { params: clean(filters), signal });
  return response.data;
};
