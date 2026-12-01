import api from "./api";
import eventService from "./eventService";
import { buscarOrdensServicoComTotal } from "./orderSearchService";

// Endpoints used by the components under src/components/osb/. Searches,
// vouchers and the contract reuse the services the pages already call; only
// the cancel/reasons endpoints, which no other service covers yet, live here.
export { listClientVouchers as getClientVouchers } from "./voucherService";
export { getCurrentContract } from "./contractService";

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

// The cancel dialog names the contract the order was signed under and its
// cancellation clause; the OS detail carries it as `contrato`.
export async function getOrderContract(orderId) {
  const response = await api.get(`/api/v1/service-orders/${orderId}/`);
  return response.data?.contrato || null;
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

export const searchOrders = (q, { signal, page = 1, pageSize = 10 } = {}) =>
  buscarOrdensServicoComTotal(q, { signal, page, pageSize });

// The production backend has no events/search/ yet; its open-events list with
// `search` is the closest match (open events only, finalized never included).
export async function searchEvents(q, { signal, includeFinalized = false, limit = 20 } = {}) {
  try {
    return await eventService.buscarEventos(q, { signal, includeFinalized, limit });
  } catch (error) {
    if (error?.response?.status !== 404) throw error;
    const data = await eventService.listarEventosAbertos({ search: q, page_size: limit }, { signal });
    return Array.isArray(data) ? data : data?.events || asList(data);
  }
}
