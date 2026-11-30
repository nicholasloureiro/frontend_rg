import api from './api';

const DASHBOARD_URL = '/api/v1/service-orders/dashboard/';

// axios `params` encodes accents and spaces ("INDICAÇÃO", "NÃO INFORMADO"),
// which the old hand-built query string sent raw. Empty filters are omitted
// so the backend applies no restriction for them.
export function montarParametrosDashboard({
  dataInicio,
  dataFim,
  atendente,
  tipoCliente,
  formaPagamento,
  canalOrigem,
} = {}) {
  const params = {
    data_inicio: dataInicio,
    data_fim: dataFim,
    atendente_id: atendente,
    tipo_cliente: tipoCliente,
    forma_pagamento: formaPagamento,
    canal_origem: canalOrigem,
  };
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== null && v !== undefined && v !== ''),
  );
}

export const dashboardService = {
  /**
   * Dados do Painel para o período e filtros dados.
   * Devolve o envelope `data` da API (ou o corpo inteiro, se vier sem envelope).
   */
  async getDashboardData(filtros = {}, { signal } = {}) {
    const response = await api.get(DASHBOARD_URL, {
      params: montarParametrosDashboard(filtros),
      signal,
    });
    const body = response.data;
    return body && typeof body === 'object' && body.data ? body.data : body;
  },

  async getAttendantMetrics(periodo = 'mes') {
    try {
      let url = `/api/v1/service-orders/attendant-metrics/`;

      if (periodo) {
        url += `?periodo=${periodo}`;
      }

      const response = await api.get(url);
      return response.data;
    } catch (error) {
      console.error('Erro ao buscar métricas de atendentes:', error);
      throw error;
    }
  }
};

export default dashboardService;
