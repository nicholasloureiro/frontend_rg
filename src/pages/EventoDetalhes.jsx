import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import '../styles/EventoDetalhes.css';
import '../styles/EventStatus.css';
import '../styles/PhaseChip.css';
import Header from '../components/Header';
import eventService from '../services/eventService';
import { supportsOrderSearch } from '../services/backendCapabilities';
import { capitalizeText } from '../utils/capitalizeText';
import { parseLocalDate } from '../utils/dateTime';
import { eventStatusInfo } from '../utils/eventStatus';
import { phaseLabel, phaseClassName } from '../utils/orderPhase';
import { formatCurrency } from '../utils/format';
import { toNumber } from '../utils/money';
import { apiErrorMessage } from '../utils/apiError';
import { appSwal, alertError, confirmDestructive, toastSuccess } from '../utils/swal';
import { canDeleteEvent, deleteEventConfirmText, deletedEventMessage } from '../utils/eventDeletion';
import { useRole } from '../hooks/useRole';
import Button from '../components/Button';
import EditEventModal from '../components/EditEventModal';
import LinkServiceOrderModal from '../components/LinkServiceOrderModal';

// date_created / date_updated are real instants, so the browser's clock is right for them.
const formatDateTime = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

// event_date is a calendar day; new Date("YYYY-MM-DD") showed the previous day in Brazil.
const formatEventDate = (value) => {
    const date = parseLocalDate(value);
    if (!date) return 'Sem data';
    return date.toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });
};

const EventoDetalhes = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [evento, setEvento] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showEditModal, setShowEditModal] = useState(false);
    const [showLinkModal, setShowLinkModal] = useState(false);
    const [unlinkingId, setUnlinkingId] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const { personType } = useRole();
    // Old backends have no OS search and reject event_id null; until the probe
    // answers, neither "Adicionar OS" nor "Desvincular" is offered.
    const [canManageOrders, setCanManageOrders] = useState(false);

    useEffect(() => {
        let alive = true;
        supportsOrderSearch().then((ok) => { if (alive) setCanManageOrders(ok); });
        return () => { alive = false; };
    }, []);

    const loadEvento = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setIsLoading(true);
        setError(null);
        try {
            const data = await eventService.buscarEventoPorId(id);
            setEvento(data);
        } catch (err) {
            console.error('Erro ao carregar evento:', err);
            setError('Não foi possível carregar os detalhes do evento.');
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (id) loadEvento();
    }, [id, loadEvento]);

    const handleVoltar = () => navigate('/eventos');

    const handleUnlink = async (ordem) => {
        const confirmed = await confirmDestructive({
            title: `Desvincular a OS #${ordem.id}?`,
            text: `A OS de ${capitalizeText(ordem.client_name) || 'cliente sem nome'} continua existindo, apenas deixa de pertencer a este evento.`,
            confirmText: 'Desvincular OS',
        });
        if (!confirmed) return;
        setUnlinkingId(ordem.id);
        try {
            await eventService.desvincularOS(ordem.id);
            await loadEvento({ silent: true });
        } catch (err) {
            appSwal.fire({
                icon: 'error',
                title: 'Não foi possível desvincular',
                text: apiErrorMessage(err, 'Tente novamente em instantes.'),
                confirmButtonText: 'Entendi',
            });
        } finally {
            setUnlinkingId(null);
        }
    };

    const handleDelete = async () => {
        const linked = evento.service_orders_count ?? (Array.isArray(evento.service_orders) ? evento.service_orders.length : 0);
        const nome = evento.name ? capitalizeText(evento.name) : 'sem nome';
        // confirmDestructive passes title/text as plain text, so the event name cannot inject markup.
        const confirmed = await confirmDestructive({
            title: `Excluir o evento ${nome}?`,
            text: deleteEventConfirmText(linked),
            confirmText: 'Excluir evento',
        });
        if (!confirmed) return;
        setDeleting(true);
        try {
            const response = await eventService.deletarEvento(evento.id ?? id);
            navigate('/eventos');
            toastSuccess(deletedEventMessage(response));
        } catch (err) {
            // 403 (sem permissão) and 404 (já excluído) come with a pt-BR message from the API.
            const fallback = err?.response?.status === 404
                ? 'Este evento não existe mais (talvez já tenha sido excluído).'
                : 'Tente novamente em instantes.';
            alertError('Não foi possível excluir o evento', apiErrorMessage(err, fallback));
            setDeleting(false);
        }
    };

    if (isLoading) {
        return (
            <>
                <Header nomeHeader="Detalhes do evento" />
                <div className="evento-detalhes-container">
                    <div className="loading-state" role="status">
                        <div className="spinner" style={{ color: 'var(--color-accent)' }}></div>
                        <p>Carregando detalhes do evento...</p>
                    </div>
                </div>
            </>
        );
    }

    if (error || !evento) {
        return (
            <>
                <Header nomeHeader="Detalhes do evento" />
                <div className="evento-detalhes-container">
                    <div className="error-state" role="alert">
                        <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
                        <h3>{error ? 'Erro ao carregar evento' : 'Evento não encontrado'}</h3>
                        <p>{error || 'O evento solicitado não foi encontrado.'}</p>
                        <div className="error-actions">
                            {error && (
                                <button type="button" className="btn-retry" onClick={() => loadEvento()}>
                                    <i className="bi bi-arrow-clockwise" aria-hidden="true"></i>
                                    Tentar novamente
                                </button>
                            )}
                            <button type="button" className="btn-back" onClick={handleVoltar}>
                                <i className="bi bi-arrow-left" aria-hidden="true"></i>
                                Voltar para eventos
                            </button>
                        </div>
                    </div>
                </div>
            </>
        );
    }

    const status = eventStatusInfo(evento.status);
    const ordens = Array.isArray(evento.service_orders) ? evento.service_orders : [];

    return (
        <>
            <Header nomeHeader="Detalhes do evento" />
            <div className="evento-detalhes-container">
                <div className="evento-header">
                    <button type="button" className="evento-back-link" onClick={handleVoltar}>
                        <i className="bi bi-arrow-left" aria-hidden="true"></i> Voltar para eventos
                    </button>
                </div>

                <div className="evento-info-card">
                    <div className="evento-info-header">
                        <div className="evento-title-section d-flex flex-row">
                            <h1 className="evento-title">
                                {evento.name ? capitalizeText(evento.name) : 'Evento sem nome'}
                            </h1>
                        </div>
                        <div className="evento-status">
                            <span className={`status-badge event-status ${status.className}`}>
                                {status.label}
                            </span>
                        </div>
                        <div className="evento-actions d-flex flex-wrap gap-2" style={{ marginLeft: 'auto' }}>
                            <Button text="Editar evento" onClick={() => setShowEditModal(true)} variant="light" iconName="pencil" iconPosition="left" />
                            {canDeleteEvent(personType) && (
                                <Button
                                    text={deleting ? 'Excluindo…' : 'Excluir evento'}
                                    onClick={handleDelete}
                                    variant="danger"
                                    iconName="trash"
                                    iconPosition="left"
                                    disabled={deleting}
                                />
                            )}
                        </div>
                    </div>

                    <div className="evento-description">
                        <h3>Descrição</h3>
                        <p>{evento.description || 'Sem descrição'}</p>
                    </div>

                    <div className="evento-metadata">
                        <div className="metadata-item">
                            <i className="bi bi-calendar-event" aria-hidden="true"></i>
                            <div>
                                <span className="metadata-label">Data do evento</span>
                                <span className="metadata-value">{formatEventDate(evento.event_date)}</span>
                            </div>
                        </div>
                        <div className="metadata-item">
                            <i className="bi bi-calendar-plus" aria-hidden="true"></i>
                            <div>
                                <span className="metadata-label">Criado em</span>
                                <span className="metadata-value">{formatDateTime(evento.date_created)}</span>
                            </div>
                        </div>
                        <div className="metadata-item">
                            <i className="bi bi-pencil" aria-hidden="true"></i>
                            <div>
                                <span className="metadata-label">Atualizado em</span>
                                <span className="metadata-value">{formatDateTime(evento.date_updated)}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="ordens-servico-card">
                    <div className="card-header evento-os-header">
                        <h2>
                            <i className="bi bi-clipboard-check" aria-hidden="true"></i>
                            Ordens de serviço ({evento.service_orders_count ?? ordens.length})
                        </h2>
                        {canManageOrders && (
                            <Button
                                text="Adicionar OS"
                                variant="primary"
                                iconName="plus"
                                iconPosition="left"
                                onClick={() => setShowLinkModal(true)}
                            />
                        )}
                    </div>

                    <div className="ordens-servico-content">
                        {ordens.length === 0 ? (
                            <div className="no-ordens">
                                <i className="bi bi-clipboard-x" aria-hidden="true"></i>
                                <p>Nenhuma OS vinculada a este evento.</p>
                            </div>
                        ) : (
                            <ul className="ordens-servico-list">
                                {ordens.map((ordem) => (
                                    <li key={ordem.id} className="ordem-item">
                                        <Link to={`/ordens/${ordem.id}`} className="ordem-link">
                                            <span className="ordem-numero-id">OS #{ordem.id}</span>
                                            <span className="ordem-cliente">{capitalizeText(ordem.client_name) || 'Cliente sem nome'}</span>
                                            <span className={phaseClassName(ordem.phase)}>{phaseLabel(ordem.phase)}</span>
                                            <span className="ordem-total">Total {formatCurrency(toNumber(ordem.total_value))}</span>
                                            <span className="ordem-criado">Criada em {formatDateTime(ordem.date_created)}</span>
                                        </Link>
                                        {canManageOrders && (
                                            <button
                                                type="button"
                                                className="ordem-unlink"
                                                onClick={() => handleUnlink(ordem)}
                                                disabled={unlinkingId === ordem.id}
                                                aria-label={`Desvincular a OS #${ordem.id} deste evento`}
                                            >
                                                {unlinkingId === ordem.id ? 'Desvinculando…' : 'Desvincular'}
                                            </button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>

            <EditEventModal
                show={showEditModal}
                onClose={() => setShowEditModal(false)}
                eventData={evento}
                onEventUpdated={() => loadEvento({ silent: true })}
            />
            <LinkServiceOrderModal
                show={canManageOrders && showLinkModal}
                onClose={() => setShowLinkModal(false)}
                evento={evento}
                linkedIds={ordens.map((o) => o.id)}
                onLinked={() => loadEvento({ silent: true })}
            />
        </>
    );
};

export default EventoDetalhes;
