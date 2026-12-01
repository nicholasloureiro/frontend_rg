import api from './api';

export const clientService = {
    // Buscar cliente por CPF
    buscarPorCPF: async (cpf) => {
        try {
            const response = await api.get(`/api/v1/clients/search/?cpf=${cpf}`);
            return response.data;
        } catch (error) {
            // 404 = CPF not registered yet, the normal case for a new client.
            if (error.response?.status !== 404) {
                console.error('Erro ao buscar cliente por CPF:', error);
            }
            throw error;
        }
    },

    // Always 200: {valid, normalized, formatted, exists, person: {id, name, is_infant} | null, message}.
    // Used to warn before saving that a CPF already belongs to someone else.
    validarCPF: async (cpf) => {
        const response = await api.get('/api/v1/clients/validate-cpf/', { params: { cpf } });
        return response.data;
    },

    // Buscar cliente por ID
    buscarPorId: async (id) => {
        try {
            const response = await api.get(`/api/v1/clients/${id}/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao buscar cliente por ID:', error);
            throw error;
        }
    },

    // Listar todos os clientes com paginação e busca
    // `signal` lets the list abort a stale search while the user keeps typing.
    listarTodos: async (params = {}, { signal } = {}) => {
        try {
            const queryParams = new URLSearchParams();
            if (params.page) queryParams.append('page', params.page);
            if (params.page_size) queryParams.append('page_size', params.page_size);
            if (params.search) queryParams.append('search', params.search);
            
            const queryString = queryParams.toString();
            const url = `/api/v1/clients/list/${queryString ? `?${queryString}` : ''}`;
            const response = await api.get(url, { signal });
            return response.data;
        } catch (error) {
            console.error('Erro ao listar clientes:', error);
            throw error.response?.data || error;
        }
    },

    // Criar novo cliente
    criar: async (dadosCliente) => {
        try {
            const response = await api.post('/api/v1/clients/register/', dadosCliente);
            return response.data;
        } catch (error) {
            console.error('Erro ao criar cliente:', error);
            throw error;
        }
    },

    // Edits by id. register/ only creates: an edit sent there made a second
    // person with the typed CPF. This endpoint never changes the CPF (that is
    // atualizarCPF, admin only); an absent key keeps the stored value.
    atualizar: async (id, dadosCliente) => {
        try {
            const response = await api.put(`/api/v1/clients/${id}/update/`, dadosCliente);
            return response.data;
        } catch (error) {
            console.error('Erro ao atualizar cliente:', error);
            throw error;
        }
    },

    // Excluir cliente (admin only)
    excluir: async (personId) => {
        try {
            const response = await api.delete(`/api/v1/clients/${personId}/delete/`);
            return response.data;
        } catch (error) {
            console.error('Erro ao excluir cliente:', error);
            throw error;
        }
    },

    // Atualizar CPF do cliente (admin only)
    atualizarCPF: async (personId, cpf) => {
        try {
            const response = await api.put(`/api/v1/clients/${personId}/update-cpf/`, { cpf });
            return response.data;
        } catch (error) {
            console.error('Erro ao atualizar CPF:', error);
            throw error;
        }
    },
};