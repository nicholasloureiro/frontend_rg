import api from "./api";

const BASE = "/api/v1/service-orders/reasons/";

export const listReasons = async (kind, { includeInactive = true, signal } = {}) => {
  const response = await api.get(BASE, {
    params: { kind, include_inactive: includeInactive ? "true" : undefined },
    signal,
  });
  return response.data;
};

export const createReason = async ({ name, kind, sort_order }) => {
  const response = await api.post(BASE, { name, kind, sort_order });
  return response.data;
};

// PATCH, never DELETE: the backend's DELETE only deactivates, and reactivating
// needs the same call anyway.
export const updateReason = async (id, patch) => {
  const response = await api.patch(`${BASE}${id}/`, patch);
  return response.data;
};
