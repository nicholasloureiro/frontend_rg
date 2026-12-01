import api from './api';

const asList = (data) => {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
};

// GET service-orders/search/ looks across every phase by client name, CPF or
// OS number; the per-tab list search cannot find an OS outside its tab.
// The global search box needs the total to say "mostrando 10 de N".
export async function buscarOrdensServicoComTotal(q, { page = 1, pageSize = 20, signal } = {}) {
  const response = await api.get('/api/v1/service-orders/search/', {
    params: { q, page, page_size: pageSize },
    signal,
  });
  const data = response.data;
  const results = asList(data);
  return { results, count: data?.count ?? results.length };
}

export async function buscarOrdensServico(q, options) {
  const { results } = await buscarOrdensServicoComTotal(q, options);
  return results;
}

export default { buscarOrdensServico, buscarOrdensServicoComTotal };
