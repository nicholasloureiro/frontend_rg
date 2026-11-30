import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Pagination } from '@mui/material';
import '../styles/Eventos.css';
import '../styles/EventStatus.css';
import Header from '../components/Header';
import eventService from '../services/eventService';
import { supportsOrderSearch } from '../services/backendCapabilities';
import { capitalizeText } from '../utils/capitalizeText';
import { formatDateBR } from '../utils/dateTime';
import { eventStatusInfo } from '../utils/eventStatus';
import Button from '../components/Button';
import CreateEventModal from '../components/CreateEventModal';

const PAGE_SIZE = 50;

const formatServiceOrdersCount = (count) => {
    if (!count) return 'Nenhuma OS';
    if (count === 1) return '1 OS';
    return `${count} OS`;
};

const isAbort = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED' || error?.name === 'AbortError';

const Eventos = () => {
    const [eventos, setEventos] = useState([]);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [showFinalized, setShowFinalized] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const abortRef = useRef(null);
    // Old backends ignore include_finalized and always list every event, so the
    // toggle would do nothing; it appears only on a backend that honours it.
    const [canFilterFinalized, setCanFilterFinalized] = useState(false);

    useEffect(() => {
        let alive = true;
        supportsOrderSearch().then((ok) => { if (alive) setCanFilterFinalized(ok); });
        return () => { alive = false; };
    }, []);

    const loadEventos = useCallback(async (page, search, includeFinalized) => {
        // A slow answer for "form" must not overwrite the one for "formatura".
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setIsLoading(true);
        setError(null);
        try {
            const params = { page, page_size: PAGE_SIZE, include_finalized: includeFinalized };
            if (search.trim()) params.search = search.trim();
            const data = await eventService.listarEventosAbertos(params, { signal: controller.signal });
            if (data && typeof data === 'object' && Array.isArray(data.events)) {
                setEventos(data.events);
                setCurrentPage(data.page || page);
                setTotalPages(data.total_pages || 1);
                setTotalCount(data.count ?? data.events.length);
            } else {
                const list = Array.isArray(data) ? data : [];
                setEventos(list);
                setCurrentPage(1);
                setTotalPages(1);
                setTotalCount(list.length);
            }
            setHasLoaded(true);
        } catch (err) {
            if (isAbort(err)) return;
            console.error('Erro ao carregar eventos:', err);
            setError('Não foi possível carregar a lista de eventos.');
        } finally {
            if (abortRef.current === controller) setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        const timeoutId = setTimeout(() => {
            loadEventos(1, searchTerm, showFinalized);
        }, searchTerm === '' ? 0 : 400);
        return () => clearTimeout(timeoutId);
    }, [searchTerm, showFinalized, loadEventos]);

    useEffect(() => () => abortRef.current?.abort(), []);

    const handlePageChange = (_event, value) => {
        setCurrentPage(value);
        loadEventos(value, searchTerm, showFinalized);
    };

    const handleEventCreated = () => {
        setCurrentPage(1);
        loadEventos(1, searchTerm, showFinalized);
    };

    const showSkeleton = isLoading && !hasLoaded;

    return (
        <>
            <Header nomeHeader="Eventos" />
            <div className="eventos-container">
                <div className="list-section">
                    <div className="list-header">
                        <div className="search-container">
                            {/* Never disabled: disabling it on each request stole focus mid-typing. */}
                            <input
                                type="search"
                                placeholder="Buscar evento por nome"
                                aria-label="Buscar evento por nome"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="search-input"
                            />
                            <i className="bi bi-search search-icon" aria-hidden="true"></i>
                        </div>

                        {canFilterFinalized && (
                            <label className="eventos-toggle">
                                <input
                                    type="checkbox"
                                    checked={showFinalized}
                                    onChange={(e) => setShowFinalized(e.target.checked)}
                                />
                                <span>Mostrar finalizados</span>
                            </label>
                        )}

                        <div className="btn-container">
                            <Button
                                text="Criar evento"
                                variant="primary"
                                iconName="plus"
                                iconPosition="left"
                                onClick={() => setShowCreateModal(true)}
                            />
                        </div>
                    </div>

                    {error && hasLoaded && (
                        <div className="eventos-error-banner" role="alert">
                            <span>{error} Os eventos abaixo podem estar desatualizados.</span>
                            <Button
                                variant="primary"
                                text="Tentar novamente"
                                onClick={() => loadEventos(currentPage, searchTerm, showFinalized)}
                            />
                        </div>
                    )}

                    <div
                        className={`eventos-list ${showSkeleton ? 'd-flex flex-wrap gap-3' : ''} ${isLoading && hasLoaded ? 'is-refreshing' : ''}`}
                        aria-busy={isLoading}
                    >
                        {showSkeleton ? (
                            Array.from({ length: 12 }).map((_, index) => (
                                <div key={index} className="evento-skeleton">
                                    <div className="skeleton-content">
                                        <div className="skeleton-title"></div>
                                        <div className="skeleton-description"></div>
                                        <div className="skeleton-details">
                                            <div className="skeleton-detail"></div>
                                            <div className="skeleton-detail"></div>
                                        </div>
                                    </div>
                                </div>
                            ))
                        ) : error && !hasLoaded ? (
                            <div className="error-state">
                                <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
                                <h3>Erro ao carregar eventos</h3>
                                <p>{error}</p>
                                <Button
                                    variant="primary"
                                    iconName="arrow-clockwise"
                                    iconPosition="left"
                                    text="Tentar novamente"
                                    onClick={() => loadEventos(currentPage, searchTerm, showFinalized)}
                                />
                            </div>
                        ) : eventos.length === 0 ? (
                            <div className="no-results">
                                <i className="bi bi-calendar-event" style={{ color: 'var(--color-accent)' }} aria-hidden="true"></i>
                                <p>
                                    {searchTerm.trim()
                                        ? `Nenhum evento encontrado para "${searchTerm.trim()}".`
                                        : 'Nenhum evento encontrado.'}
                                </p>
                                {canFilterFinalized && !showFinalized && (
                                    <button type="button" className="eventos-link-button" onClick={() => setShowFinalized(true)}>
                                        Procurar também nos finalizados
                                    </button>
                                )}
                            </div>
                        ) : (
                            <>
                                <div className="eventos-grid">
                                    {eventos.map((evento) => {
                                        const status = eventStatusInfo(evento.status);
                                        return (
                                            <Link
                                                key={evento.id}
                                                to={`/eventos/${evento.id}`}
                                                className="evento-card"
                                            >
                                                <div className="evento-card-header">
                                                    <h3 className="evento-title">
                                                        {evento.name ? capitalizeText(evento.name) : 'Evento sem nome'}
                                                    </h3>
                                                </div>

                                                <div className="evento-card-body">
                                                    <p className="evento-description evento-description--clamp">
                                                        {evento.description || 'Sem descrição'}
                                                    </p>

                                                    <div className="evento-details">
                                                        <div className="evento-detail">
                                                            <i className="bi bi-calendar-event" aria-hidden="true"></i>
                                                            <span>{evento.event_date ? formatDateBR(evento.event_date) : 'Sem data'}</span>
                                                        </div>
                                                        <div className="evento-detail">
                                                            <i className="bi bi-clipboard-check" aria-hidden="true"></i>
                                                            <span>{formatServiceOrdersCount(evento.service_orders_count)}</span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="evento-card-footer">
                                                    <div className="evento-status">
                                                        <span className={`status-badge event-status ${status.className}`}>
                                                            {status.label}
                                                        </span>
                                                    </div>
                                                    <div className="evento-arrow" aria-hidden="true">
                                                        <i className="bi bi-arrow-right"></i>
                                                    </div>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>

                                {totalPages > 1 && (
                                    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '24px', flexWrap: 'wrap' }}>
                                        <Pagination
                                            count={totalPages}
                                            page={currentPage}
                                            onChange={handlePageChange}
                                            color="primary"
                                            disabled={isLoading}
                                            showFirstButton
                                            showLastButton
                                        />
                                        <span style={{ color: 'var(--color-text-secondary)', fontSize: '14px' }}>
                                            {totalCount} evento{totalCount !== 1 ? 's' : ''} encontrado{totalCount !== 1 ? 's' : ''}
                                        </span>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>

            <CreateEventModal
                show={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onEventCreated={handleEventCreated}
            />
        </>
    );
};

export default Eventos;
