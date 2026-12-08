import api from './api';

export const serviceOrderService = {
    // Buscar ordens de serviço por fase
    getServiceOrdersByPhase: async (phaseName) => {
        try {
            const response = await api.get(`/api/v1/service-orders/v2/phase/${phaseName}/?page_size=2   `);
            return response.data;
        } catch (error) {
            console.error('Erro ao buscar ordens de serviço:', error);
            throw error;
        }
    },

    // Buscar uma ordem de serviço específica por ID
    getServiceOrderById: async (id) => {
        try {
            const response = await api.get(`/api/v1/service-orders/${id}/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao buscar ordem de serviço:', error);
            throw error;
        }
    },

    // Criar nova ordem de serviço
    createServiceOrder: async (orderData) => {
        try {
            const response = await api.post('/api/v1/service-orders/', orderData);
            return response.data;
        } catch (error) {
            console.error('Erro ao criar ordem de serviço:', error);
            throw error;
        }
    },

    // Atualizar ordem de serviço
    updateServiceOrder: async (id, orderData, draft = false) => {
        try {
            const url = `/api/v1/service-orders/${id}/update/${draft ? '?draft=true' : ''}`;
            const response = await api.put(url, orderData);
            return response.data;
        } catch (error) {
            console.error('Erro ao atualizar ordem de serviço:', error);
            throw error;
        }
    },

    // Deletar ordem de serviço
    deleteServiceOrder: async (id) => {
        try {
            const response = await api.delete(`/api/v1/service-orders/${id}/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao deletar ordem de serviço:', error);
            throw error;
        }
    },

    // Finalizar ordem de serviço (marcar como devolvida)
    finishServiceOrder: async (id) => {
        try {
            const response = await api.post(`/api/v1/service-orders/${id}/mark-paid/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao finalizar ordem de serviço:', error);
            throw error;
        }
    },

    // Marcar ordem de serviço como retirada
    pickUpServiceOrder: async (id, paymentData = null) => {
        try {
            const requestData = {};
            
            // Se há dados de pagamento, inclui no request
            if (paymentData && paymentData.receiveRemainingPayment) {
                requestData.receive_remaining_payment = true;
                requestData.remaining_amount = paymentData.remainingAmount;
                
                // Parcelas (crédito) and voucher_id (voucher redemption) go
                // through untouched; the backend validates both.
                requestData.payment_forms = paymentData.paymentForms.map(form => ({
                    amount: form.amount,
                    forma_pagamento: form.forma_pagamento,
                    ...(form.parcelas ? { parcelas: form.parcelas } : {}),
                    ...(form.voucher_id !== undefined && form.voucher_id !== null ? { voucher_id: form.voucher_id } : {}),
                }));
            }
            
            const response = await api.post(`/api/v1/service-orders/${id}/mark-retrieved/`, requestData);
            return response.data;
        } catch (error) {
            console.error('Erro ao marcar ordem como retirada:', error);
            throw error;
        }
    },

    // Cancelar ordem de serviço
    refuseServiceOrder: async (id, justification, justificationReasonId) => {
        try {
            const requestData = {
                justification_refusal: justification
            };
            
            if (justificationReasonId) {
                requestData.justification_reason_id = justificationReasonId;
            }
            
            const response = await api.post(`/api/v1/service-orders/${id}/refuse/`, requestData);
            return response.data;
        } catch (error) {
            console.error('Erro ao cancelar ordem de serviço:', error);
            throw error;
        }
    },

    // Buscar ordens de serviço com filtros
    searchServiceOrders: async (phase, filters = {}, options = {}) => {
        try {
            const params = new URLSearchParams();

            // Adiciona filtros se fornecidos
            if (filters.search) {
                params.append('search', filters.search);
            }
            if (filters.start_date) {
                params.append('start_date', filters.start_date);
            }
            if (filters.end_date) {
                params.append('end_date', filters.end_date);
            }
            // paginação
            if (filters.page) {
                params.append('page', filters.page);
            }
            if (filters.page_size) {
                params.append('page_size', filters.page_size);
            }
            // ordenação
            if (filters.ordering) {
                params.append('ordering', filters.ordering);
            }
            // filtro de data
            if (filters.filter_date) {
                params.append('filter_date', filters.filter_date);
            }
            // uma OS só (a lista mostrando onde ela está)
            if (filters.id) {
                params.append('id', filters.id);
            }

            const queryString = params.toString();
            const url = `/api/v1/service-orders/v2/phase/${phase}/${queryString ? `?${queryString}` : ''}`;

            const response = await api.get(url, { signal: options.signal });
            return response.data;
        } catch (error) {
            if (error.code !== 'ERR_CANCELED') {
                console.error('Erro ao buscar ordens de serviço:', error);
            }
            throw error;
        }
    },

    // Contagem de OS de cada aba da tela de ordens
    getPhaseCounts: async () => {
        const response = await api.get('/api/v1/service-orders/phase-counts/');
        return response.data;
    },

    // Buscar ordens de serviço por cliente (locatário)
    getServiceOrdersByRenter: async (renterId) => {
        try {
            const response = await api.get(`/api/v1/service-orders/renter/${renterId}/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao buscar ordens de serviço do cliente:', error);
            throw error;
        }
    },

    // Marcar ordem como produzida (pronta)
    markAsReady: async (id) => {
        try {
            const response = await api.post(`/api/v1/service-orders/${id}/mark-ready/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao marcar ordem como produzida:', error);
            throw error;
        }
    },

    // Retornar ordem recusada para pendente
    returnToPending: async (id) => {
        try {
            const response = await api.post(`/api/v1/service-orders/${id}/return-to-pending/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao retornar ordem para pendente:', error);
            throw error;
        }
    },

    // Deletar lançamento (ordem de serviço virtual)
    deleteVirtualServiceOrder: async (id) => {
        try {
            const response = await api.delete(`/api/v1/service-orders/virtual/${id}/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao deletar lançamento:', error);
            throw error;
        }
    },

    // Lançar estorno (admin only)
    refundServiceOrder: async (id, { amount, forma_pagamento, motivo, data }) => {
        try {
            const payload = { amount, forma_pagamento, motivo };
            if (data) payload.data = data;
            const response = await api.post(`/api/v1/service-orders/${id}/refund/`, payload);
            return response.data;
        } catch (error) {
            console.error('Erro ao lançar estorno:', error);
            throw error;
        }
    },

    // Adicionar pagamento parcial sem mudar fase. Each payment may include `data` (YYYY-MM-DD).
    addPayment: async (id, payments) => {
        try {
            const response = await api.post(`/api/v1/service-orders/${id}/add-payment/`, { payments });
            return response.data;
        } catch (error) {
            console.error('Erro ao adicionar pagamento:', error);
            throw error;
        }
    },

    // Editar uma entrada de pagamento (admin only). fields: { amount, forma_pagamento, tipo, data, motivo }
    updatePaymentEntry: async (orderId, entryId, fields) => {
        try {
            const response = await api.patch(
                `/api/v1/service-orders/${orderId}/payments/${entryId}/`,
                fields,
            );
            return response.data;
        } catch (error) {
            console.error('Erro ao editar pagamento:', error);
            throw error;
        }
    },

    // Remover uma entrada de pagamento (admin only)
    deletePaymentEntry: async (orderId, entryId) => {
        try {
            const response = await api.delete(
                `/api/v1/service-orders/${orderId}/payments/${entryId}/`,
            );
            return response.data;
        } catch (error) {
            console.error('Erro ao remover pagamento:', error);
            throw error;
        }
    },

    // Alterar fase da OS (admin only)
    changePhase: async (id, targetPhase) => {
        try {
            const response = await api.post(`/api/v1/service-orders/${id}/change-phase/`, { target_phase: targetPhase });
            return response.data;
        } catch (error) {
            console.error('Erro ao alterar fase:', error);
            throw error;
        }
    },

    // Planilha (spreadsheet view)
    getPlanilha: async (filters = {}) => {
        try {
            const response = await api.get('/api/v1/service-orders/planilha/', { params: filters });
            return response.data;
        } catch (error) {
            console.error('Erro ao buscar dados da planilha:', error);
            throw error;
        }
    },
};