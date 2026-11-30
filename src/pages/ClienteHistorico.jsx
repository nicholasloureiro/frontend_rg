import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { serviceOrderService } from '../services/serviceOrderService';
import { clientService } from '../services/clientService';
import { capitalizeText } from '../utils/capitalizeText';
import Header from '../components/Header';
import HistorySearch from '../components/HistorySearch';
import '../styles/ClienteHistorico.css';
import Button from '../components/Button';
import '../styles/PhaseChip.css';
import { formatDateBR } from '../utils/dateTime';
import { toNumber } from '../utils/money';
import { phaseLabel, phaseClassName } from '../utils/orderPhases';

const isAbort = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED';

const formatCurrency = (value) => {
    if (value === null || value === undefined || value === '') return '—';
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(toNumber(value));
};

const ClienteHistorico = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [client, setClient] = useState(null);
    const [serviceOrders, setServiceOrders] = useState([]);
    const [filteredOrders, setFilteredOrders] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingOrders, setIsLoadingOrders] = useState(false);
    const [error, setError] = useState(null);
    const [ordersError, setOrdersError] = useState(null);
    const [expandedOrders, setExpandedOrders] = useState(new Set());

    const loadServiceOrders = useCallback(async () => {
        setIsLoadingOrders(true);
        setOrdersError(null);
        try {
            const data = await serviceOrderService.getServiceOrdersByRenter(id);
            const orders = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
            setServiceOrders(orders);
            setFilteredOrders(orders);
        } catch (err) {
            if (isAbort(err)) return;
            console.error('Erro ao carregar histórico do cliente:', err);
            setOrdersError('Não foi possível carregar o histórico de ordens de serviço.');
        } finally {
            setIsLoadingOrders(false);
        }
    }, [id]);

    // The two requests are independent: a failing history used to replace the
    // whole page with "Erro ao carregar cliente" even when the client loaded.
    const loadClientData = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        const [clientResult] = await Promise.allSettled([
            clientService.buscarPorId(id),
            loadServiceOrders(),
        ]);
        if (clientResult.status === 'fulfilled') {
            setClient(clientResult.value);
        } else {
            console.error('Erro ao carregar dados do cliente:', clientResult.reason);
            setError('Não foi possível carregar os dados do cliente.');
        }
        setIsLoading(false);
    }, [id, loadServiceOrders]);

    useEffect(() => {
        if (id) loadClientData();
    }, [id, loadClientData]);

    // Calendar days from the API; new Date("YYYY-MM-DD") showed the day before (OS-4).
    const formatDate = (value) => formatDateBR(value);

    const toggleOrderExpansion = (orderId) => {
        setExpandedOrders(prev => {
            const newSet = new Set(prev);
            if (newSet.has(orderId)) {
                newSet.delete(orderId);
            } else {
                newSet.add(orderId);
            }
            return newSet;
        });
    };

    const handleGoBack = () => {
        navigate('/clientes');
    };

    // Função para lidar com os resultados filtrados
    const handleFilteredResults = (filtered) => {
        setFilteredOrders(filtered);
    };

    // Função para limpar filtros
    const handleClearFilters = () => {
        setFilteredOrders(serviceOrders);
    };

    if (isLoading) {
        return (
            <>
                <Header nomeHeader="Histórico do Cliente" />
                <div className="cliente-historico-container">
                    <div className="loading-state">
                        <div className="spinner"></div>
                        <p>Carregando dados do cliente...</p>
                    </div>
                </div>
            </>
        );
    }

    if (error || !client) {
        return (
            <>
                <Header nomeHeader="Histórico do Cliente" />
                <div className="cliente-historico-container">
                    <div className="error-state">
                        <i className="bi bi-exclamation-triangle"></i>
                        <h3>Erro ao carregar cliente</h3>
                        <p>{error || 'Cliente não encontrado.'}</p>
                        <button
                            type="button"
                            className="btn-retry"
                            onClick={loadClientData}
                            disabled={isLoading}
                        >
                            Tentar novamente
                        </button>
                        <button
                            className="btn-back"
                            onClick={handleGoBack}
                        >
                            Voltar para Clientes
                        </button>
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <Header nomeHeader="Histórico do Cliente" />
            <div className="cliente-historico-container">
                {/* Botão de voltar */}
                <div className="back-button-container">
                    <Button text="Voltar para Clientes" onClick={handleGoBack} iconName="arrow-left" iconPosition="left" />
                </div>

                {/* Informações do cliente */}
                <div className="client-info">
                    <div className="client-header">
                        <div className="client-avatar">
                            {client.name ? client.name.charAt(0).toUpperCase() : '?'}
                        </div>
                        <div className="client-details">
                            <h2>{capitalizeText(client.name || 'Cliente')}</h2>
                            <p>CPF: {client.cpf || '-'}</p>
                            <p>E-mail: {client.email || '-'}</p>
                            <p>Telefone: {client.phone || '-'}</p>
                        </div>
                    </div>
                </div>

                {/* Sistema de busca */}
                <div className="search-section">
                    <HistorySearch
                        serviceOrders={serviceOrders}
                        onFilteredResults={handleFilteredResults}
                        onClearFilters={handleClearFilters}
                        isLoading={isLoadingOrders}
                    />
                </div>

                {/* Histórico de ordens de serviço */}
                <div className="service-orders-section">
                    <div className="section-header">
                        <h3 className="section-title d-flex align-items-center gap-2">Histórico de Ordens de Serviço <span className="filtered-count">{filteredOrders.length}</span></h3>
                        <div className="section-actions">
                            <div className="results-info">
                                {filteredOrders.length !== serviceOrders.length && (
                                    <span className="filtered-count">
                                        Mostrando {filteredOrders.length} de {serviceOrders.length} ordens
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {ordersError ? (
                        <div className="orders-error" role="alert">
                            <p>{ordersError}</p>
                            <button type="button" className="btn-retry" onClick={loadServiceOrders} disabled={isLoadingOrders}>
                                {isLoadingOrders ? 'Tentando…' : 'Tentar novamente'}
                            </button>
                        </div>
                    ) : isLoadingOrders ? (
                        <div className="loading-state">
                            <div className="spinner"></div>
                            <p>Carregando histórico...</p>
                        </div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="no-orders">
                            <i className="bi bi-clipboard"></i>
                            <p>
                                {serviceOrders.length === 0 
                                    ? 'Nenhuma ordem de serviço encontrada para este cliente.'
                                    : 'Nenhuma ordem encontrada com os termos de busca.'
                                }
                            </p>
                        </div>
                    ) : (
                        <div className="service-orders-list">
                            <div className="orders-container">
                                {filteredOrders.map((order) => {
                                    const isExpanded = expandedOrders.has(order.id);

                                    return (
                                        <div key={order.id} className="service-order-card">
                                            {/* Cabeçalho sempre visível - clicável para expandir/colapsar */}
                                            <div
                                                className="order-header collapsible-header"
                                                onClick={() => toggleOrderExpansion(order.id)}
                                            >
                                                <div className="order-id">
                                                    <strong>OS #{order.id}</strong>
                                                    <span className={phaseClassName(order.phase_status)}>
                                                        {phaseLabel(order.phase_status)}
                                                    </span>
                                                </div>
                                                <div className="order-header-right">
                                                    <div className="order-value">
                                                        {formatCurrency(order.total_value)}
                                                    </div>
                                                    <div className={`expand-icon ${isExpanded ? 'expanded' : ''}`}>
                                                        <i className="bi bi-chevron-down"></i>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Detalhes básicos sempre visíveis */}
                                            <div className="order-details d-flex flex-row flex-wrap gap-2">
                                                <div className="detail-row">
                                                    <span className="label">Evento:</span>
                                                    <span className="value">{capitalizeText(order.event_name || '-')}</span>
                                                </div>
                                                <div className="detail-row">
                                                    <span className="label">Data do Evento:</span>
                                                    <span className="value">{formatDate(order.event_date)}</span>
                                                </div>
                                                <div className="detail-row">
                                                    <span className="label">Data da Ordem:</span>
                                                    <span className="value">{formatDate(order.order_date)}</span>
                                                </div>
                                                <div className="detail-row">
                                                    <span className="label">Funcionário:</span>
                                                    <span className="value">{capitalizeText(order.employee_name || '-')}</span>
                                                </div>
                                                <div className="detail-row">
                                                    <span className="label">Atendente:</span>
                                                    <span className="value">{capitalizeText(order.attendant_name || '-')}</span>
                                                </div>
                                                <div className="detail-row">
                                             <Button text="Ver Detalhes" onClick={() => navigate(`/ordens/${order.id}`)} />
                                                </div>
                                            </div>

                                            {/* Conteúdo expandível */}
                                            <div className={`collapsible-content ${isExpanded ? 'expanded' : ''}`}>
                                                <div className="payment-info">
                                                    <div className="payment-row">
                                                        <span className="label">Valor Total:</span>
                                                        <span className="value total">{formatCurrency(order.total_value)}</span>
                                                    </div>
                                                    <div className="payment-row">
                                                        <span className="label">Pagamento Antecipado:</span>
                                                        <span className="value advance">{formatCurrency(order.advance_payment)}</span>
                                                    </div>
                                                    <div className="payment-row">
                                                        <span className="label">Pagamento Restante:</span>
                                                        <span className="value remaining">{formatCurrency(order.remaining_payment)}</span>
                                                    </div>
                                                </div>

                                                <div className="dates-info">
                                                    <div className="dates-row">
                                                        <div className="date-item">
                                                            <span className="label">Prova:</span>
                                                            <span className="value">{formatDate(order.prova_date)}</span>
                                                        </div>
                                                        <div className="date-item">
                                                            <span className="label">Retirada:</span>
                                                            <span className="value">{formatDate(order.retirada_date)}</span>
                                                        </div>
                                                        <div className="date-item">
                                                            <span className="label">Devolução:</span>
                                                            <span className="value">{formatDate(order.devolucao_date)}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {order.justificativa_atraso && (
                                                    <div className="delay-justification">
                                                        <span className="label">Justificativa de Atraso:</span>
                                                        <p className="value">{order.justificativa_atraso}</p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
};

export default ClienteHistorico;
