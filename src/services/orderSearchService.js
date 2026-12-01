import api from './api';

// GET service-orders/search/ looks across every phase by client name, CPF or
// OS number; the per-tab list search cannot find an OS outside its tab.
export async function buscarOrdensServico(q, { page = 1, pageSize = 20, signal } = {}) {
  const response = await api.get('/api/v1/service-orders/search/', {
    params: { q, page, page_size: pageSize },
    signal,
  });
  const data = response.data;
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

export default { buscarOrdensServico };
