import api from './api';

// The frontend can ship before the backend release that adds service-orders/search/,
// events/search/, unlinking (event_id null) and include_finalized. They arrive
// together, so one cheap probe tells the screens which controls to offer: a
// 404 means the old backend, and a button that only fails would mislead.
let orderSearchProbe = null;

export function isRouteMissing(error) {
  return error?.response?.status === 404;
}

export function supportsOrderSearch() {
  if (!orderSearchProbe) {
    orderSearchProbe = api
      .get('/api/v1/service-orders/search/', { params: { q: '0', page_size: 1 } })
      .then(() => true)
      .catch((error) => {
        if (isRouteMissing(error)) return false;
        // Network blip or 5xx: say "no" for now but probe again next time,
        // instead of hiding the feature for the whole session.
        orderSearchProbe = null;
        return false;
      });
  }
  return orderSearchProbe;
}

// Tests only.
export function resetCapabilityProbes() {
  orderSearchProbe = null;
}
