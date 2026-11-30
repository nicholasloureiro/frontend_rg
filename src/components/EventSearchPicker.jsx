import React, { useEffect, useId, useRef, useState } from 'react';
import eventService from '../services/eventService';
import { capitalizeText } from '../utils/capitalizeText';
import { formatDateBR } from '../utils/dateTime';
import '../styles/EventSearchPicker.css';

const isAbort = (error) => error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED' || error?.name === 'AbortError';

// Older backends lack events/search/; the list endpoint with `search` is the
// closest equivalent (open events only).
async function searchEvents(q, signal) {
  try {
    return await eventService.buscarEventos(q, { limit: 20, signal });
  } catch (error) {
    if (error?.response?.status !== 404) throw error;
    const data = await eventService.listarEventosAbertos({ search: q, page_size: 20 }, { signal });
    return Array.isArray(data) ? data : data?.events || [];
  }
}

const eventLabel = (evento) => {
  const name = capitalizeText(String(evento?.name || '').toLowerCase()) || 'Evento sem nome';
  return evento?.event_date ? `${name} · ${formatDateBR(evento.event_date)}` : `${name} · sem data`;
};

/**
 * Server-side event search: the old picker loaded every open event once,
 * cached a truncated list for 5 minutes and filtered it in the browser.
 */
const EventSearchPicker = ({ id, value, onChange, error }) => {
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [active, setActive] = useState(-1);
  const abortRef = useRef(null);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus('loading');
      try {
        const list = await searchEvents(query.trim(), controller.signal);
        setResults(list);
        setActive(list.length ? 0 : -1);
        setStatus('done');
      } catch (err) {
        if (!isAbort(err)) setStatus('error');
      }
    }, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [query, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = (evento) => {
    onChange(evento);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && open && results[active]) {
      // Enter picks the highlighted event instead of submitting the triagem.
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  if (value) {
    return (
      <div className="event-picker-selected">
        <span>{eventLabel(value)}</span>
        <button type="button" onClick={() => onChange(null)} aria-label="Trocar evento">Trocar</button>
      </div>
    );
  }

  return (
    <div className="event-picker" ref={boxRef}>
      <input
        id={id}
        type="search"
        className={`form-input ${error ? 'error' : ''}`}
        placeholder="Buscar evento por nome"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
      />
      {open && (
        <ul id={listId} className="event-picker-list" role="listbox" aria-busy={status === 'loading'}>
          {status === 'error' && <li className="event-picker-note">Não foi possível buscar eventos. Tente de novo.</li>}
          {status === 'done' && results.length === 0 && (
            <li className="event-picker-note">Nenhum evento encontrado{query.trim() ? ` para "${query.trim()}"` : ''}.</li>
          )}
          {status === 'loading' && results.length === 0 && <li className="event-picker-note">Buscando…</li>}
          {results.map((evento, index) => (
            <li
              key={evento.id}
              role="option"
              aria-selected={index === active}
              className={`event-picker-option ${index === active ? 'is-active' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); choose(evento); }}
              onMouseEnter={() => setActive(index)}
            >
              {eventLabel(evento)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default EventSearchPicker;
