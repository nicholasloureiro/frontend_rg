import api from './api';

const eventService = {
  // Listar eventos em aberto com paginação e filtros
  // `signal` lets the list abort a stale search when the user keeps typing.
  listarEventosAbertos: async (params = {}, { signal } = {}) => {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', params.page);
    if (params.page_size) queryParams.append('page_size', params.page_size);
    if (params.search) queryParams.append('search', params.search);
    // Older backends ignore the flag and keep hiding finalized events.
    if (params.include_finalized) queryParams.append('include_finalized', 'true');

    const queryString = queryParams.toString();
    const url = `/api/v1/events/list-with-status/${queryString ? `?${queryString}` : ''}`;
    const response = await api.get(url, { signal });
    return response.data;
  },

  // Server-side search (upcoming first) replaces loading every open event and
  // filtering a truncated, cached list in the browser.
  buscarEventos: async (q, { limit = 20, includeFinalized = false, signal } = {}) => {
    const params = { q: q || '', limit };
    if (includeFinalized) params.include_finalized = 'true';
    const response = await api.get('/api/v1/events/search/', { params, signal });
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.results)) return data.results;
    return [];
  },

  vincularOS: async (serviceOrderId, eventId) => {
    const response = await api.post('/api/v1/events/link-service-order/', {
      service_order_id: serviceOrderId,
      event_id: eventId,
    });
    return response.data;
  },

  // The backend unlinks when event_id is null.
  desvincularOS: async (serviceOrderId) => {
    const response = await api.post('/api/v1/events/link-service-order/', {
      service_order_id: serviceOrderId,
      event_id: null,
    });
    return response.data;
  },

  // Buscar evento por ID
  buscarEventoPorId: async (id) => {
    try {
      const response = await api.get(`/api/v1/events/${id}/detail/`);
      return response.data;
    } catch (error) {
      console.error('Erro ao buscar evento por ID:', error);
      throw error;
    }
  },

  // Criar novo evento
  criarEvento: async (eventoData) => {
    try {
      const response = await api.post('/api/v1/events/create/', eventoData);
      return response.data;
    } catch (error) {
      console.error('Erro ao criar evento:', error);
      throw error;
    }
  },

  // Atualizar evento
  atualizarEvento: async (id, eventoData) => {
    try {
      const response = await api.put(`/api/v1/events/${id}/update/`, eventoData);
      return response.data;
    } catch (error) {
      console.error('Erro ao atualizar evento:', error);
      throw error;
    }
  },

  // Deletar evento
  deletarEvento: async (id) => {
    try {
      const response = await api.delete(`/api/v1/events/${id}/`);
      return response.data;
    } catch (error) {
      console.error('Erro ao deletar evento:', error);
      throw error;
    }
  }
};

export default eventService;
