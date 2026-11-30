import React, { useEffect, useRef, useState } from 'react';
import Modal from './Modal';
import '../styles/PhaseChip.css';
import '../styles/LinkServiceOrderModal.css';
import eventService from '../services/eventService';
import { buscarOrdensServico } from '../services/orderSearchService';
import { capitalizeText } from '../utils/capitalizeText';
import { formatDateBR } from '../utils/dateTime';
import { phaseLabel, phaseClassName } from '../utils/orderPhases';
import { apiErrorMessage } from '../utils/apiError';
import { appSwal } from '../utils/swal';

const MIN_CHARS = 2;

const isAbort = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED' || error?.name === 'AbortError';

const LinkServiceOrderModal = ({ show, onClose, evento, linkedIds = [], onLinked }) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [status, setStatus] = useState('idle'); // idle | loading | done | error | unavailable
    const [linkingId, setLinkingId] = useState(null);
    const abortRef = useRef(null);

    useEffect(() => {
        if (!show) {
            setQuery('');
            setResults([]);
            setStatus('idle');
        }
    }, [show]);

    useEffect(() => {
        const term = query.trim();
        if (!show || term.length < MIN_CHARS) {
            abortRef.current?.abort();
            setStatus('idle');
            return undefined;
        }
        const timeout = setTimeout(async () => {
            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            setStatus('loading');
            try {
                const list = await buscarOrdensServico(term, { signal: controller.signal });
                setResults(list);
                setStatus('done');
            } catch (err) {
                if (isAbort(err)) return;
                // Older backends lack the search endpoint; say so instead of "no results".
                setStatus(err?.response?.status === 404 ? 'unavailable' : 'error');
            }
        }, 300);
        return () => clearTimeout(timeout);
    }, [query, show]);

    useEffect(() => () => abortRef.current?.abort(), []);

    const eventName = capitalizeText(evento?.name) || 'este evento';

    const handleLink = async (ordem) => {
        const currentEventId = ordem.event_id ?? null;
        if (currentEventId && currentEventId !== evento.id) {
            const result = await appSwal.fire({
                icon: 'question',
                title: `Mover a OS #${ordem.id}?`,
                text: `Ela sai de "${capitalizeText(ordem.event_name) || 'outro evento'}" e passa para "${eventName}".`,
                showCancelButton: true,
                confirmButtonText: 'Mover para este evento',
                cancelButtonText: 'Manter onde está',
                focusCancel: true,
            });
            if (!result.isConfirmed) return;
        }
        setLinkingId(ordem.id);
        try {
            const response = await eventService.vincularOS(ordem.id, evento.id);
            if (onLinked) onLinked();
            onClose();
            const warning = response?.warning || response?.warnings?.[0];
            if (warning) {
                appSwal.fire({ icon: 'info', title: `OS #${ordem.id} vinculada`, text: String(warning), confirmButtonText: 'Entendi' });
            }
        } catch (err) {
            appSwal.fire({
                icon: 'error',
                title: 'Não foi possível vincular',
                text: apiErrorMessage(err, 'Tente novamente em instantes.'),
                confirmButtonText: 'Entendi',
            });
        } finally {
            setLinkingId(null);
        }
    };

    const body = (
        <div className="link-os">
            <label htmlFor="link-os-busca" className="form-label">Buscar OS</label>
            <input
                id="link-os-busca"
                type="search"
                className="form-input link-os-input"
                placeholder="Nome do cliente, CPF ou número da OS"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
            />
            <p className="link-os-hint">Busca em todas as fases.</p>

            <div className="link-os-results" aria-live="polite" aria-busy={status === 'loading'}>
                {status === 'idle' && query.trim().length < MIN_CHARS && (
                    <p className="link-os-empty">Digite pelo menos {MIN_CHARS} letras ou o número da OS.</p>
                )}
                {status === 'loading' && results.length === 0 && <p className="link-os-empty">Buscando…</p>}
                {status === 'error' && <p className="link-os-error">Não foi possível buscar agora. Tente de novo.</p>}
                {status === 'unavailable' && (
                    <p className="link-os-error">A busca de OS ainda não está disponível no servidor.</p>
                )}
                {status === 'done' && results.length === 0 && (
                    <p className="link-os-empty">Nenhuma OS encontrada para "{query.trim()}".</p>
                )}
                {(status === 'done' || status === 'loading') && results.length > 0 && (
                    <ul className={`link-os-list ${status === 'loading' ? 'is-refreshing' : ''}`}>
                        {results.map((ordem) => {
                            const alreadyHere = ordem.event_id === evento?.id || linkedIds.includes(ordem.id);
                            const clientName = capitalizeText(ordem.client?.name || ordem.client_name) || 'Cliente sem nome';
                            return (
                                <li key={ordem.id} className="link-os-item">
                                    <div className="link-os-info">
                                        <div className="link-os-line">
                                            <strong>OS #{ordem.id}</strong>
                                            <span>{clientName}</span>
                                            <span className={phaseClassName(ordem.phase)}>{phaseLabel(ordem.phase)}</span>
                                        </div>
                                        <div className="link-os-event">
                                            {alreadyHere
                                                ? 'Já está neste evento'
                                                : ordem.event_id
                                                    ? `Evento atual: ${capitalizeText(ordem.event_name) || `#${ordem.event_id}`}${ordem.event_date ? ` (${formatDateBR(ordem.event_date)})` : ''}`
                                                    : 'Sem evento'}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="link-os-action"
                                        disabled={alreadyHere || linkingId !== null}
                                        onClick={() => handleLink(ordem)}
                                    >
                                        {linkingId === ordem.id
                                            ? 'Vinculando…'
                                            : ordem.event_id && !alreadyHere
                                                ? 'Mover para cá'
                                                : 'Vincular'}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );

    return (
        <Modal
            show={show}
            onCloseX={onClose}
            title={`Adicionar OS a ${eventName}`}
            bodyContent={body}
        />
    );
};

export default LinkServiceOrderModal;
