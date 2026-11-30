import api from "./api";

// Endpoints used by the components under src/components/osb/. They live here,
// not in serviceOrderService.js, because that file is being edited on other
// branches; the wiring stage moves them over (see wiring-guide.md).

const asList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.reasons)) return data.reasons;
  return [];
};

// A backend without the endpoint yet answers 404; the caller degrades to
// manual entry instead of showing an error.
const isMissing = (error) => [404, 405, 501].includes(error?.response?.status);

export async function getCancelPreview(orderId) {
  try {
    const response = await api.get(`/api/v1/service-orders/${orderId}/cancel-preview/`);
    return response.data;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

export async function cancelOrder(orderId, payload) {
  const response = await api.post(`/api/v1/service-orders/${orderId}/cancel/`, payload);
  return response.data;
}

// Only active reasons: an inactive one stays on old orders but is no longer
// offered (the list endpoint hides them unless include_inactive is sent, the
// filter here covers older responses that ignore the flag).
export async function getReasons(kind) {
  const response = await api.get("/api/v1/service-orders/reasons/", { params: { kind } });
  return asList(response.data).filter((r) => r && r.is_active !== false);
}

export async function getLegacyRefusalReasons() {
  const response = await api.get("/api/v1/service-orders/refusal-reasons/");
  return asList(response.data).filter((r) => r && r.is_active !== false);
}

export async function getRefusalReasons() {
  try {
    return await getReasons("RECUSA");
  } catch (error) {
    if (isMissing(error)) return getLegacyRefusalReasons();
    throw error;
  }
}

export async function getClientVouchers(personId) {
  const response = await api.get(`/api/v1/vouchers/client/${personId}/`);
  return asList(response.data);
}

export async function searchOrders(q, { signal, page = 1, pageSize = 10 } = {}) {
  const response = await api.get("/api/v1/service-orders/search/", {
    params: { q, page, page_size: pageSize },
    signal,
  });
  const data = response.data;
  return { results: asList(data), count: data?.count ?? asList(data).length };
}

export async function searchEvents(q, { signal, includeFinalized = false, limit = 20 } = {}) {
  const response = await api.get("/api/v1/events/search/", {
    params: { q, limit, include_finalized: includeFinalized },
    signal,
  });
  return asList(response.data);
}

export async function getCurrentContract() {
  const response = await api.get("/api/v1/contracts/current/");
  return response.data;
}
