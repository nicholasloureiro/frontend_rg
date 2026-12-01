import { useEffect, useId, useState } from "react";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { searchEvents } from "../../services/osExtrasService";
import { eventLabel, isPastEvent, sortEventsUpcomingFirst } from "../../utils/eventPicker";
import { formatDateBR } from "../../utils/dateTime";
import "./osb.css";

const STATUS_LABELS = { AGENDADO: "Agendado", "POSSUI PENDÊNCIAS": "Com pendências", FINALIZADO: "Finalizado" };
const isAbort = (e) => e?.name === "CanceledError" || e?.name === "AbortError" || e?.code === "ERR_CANCELED";

// Searchable event select. Replaces the open-events dropdown that loaded every
// event once and cached it: here each pause in typing asks the server, stale
// requests are aborted, and finalized events are opt-in. Inside a form that
// already renders its own label (Triagem), pass label={null} and inputId.
export default function EventPicker({
  value,
  onChange,
  search = searchEvents,
  debounceMs = 350,
  label = "Evento",
  inputId,
  invalid = false,
  allowFinalized = true,
  clearLabel = "Desvincular",
}) {
  const id = useId();
  const fieldId = inputId || `${id}-input`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [includeFinalized, setIncludeFinalized] = useState(false);
  const [active, setActive] = useState(-1);
  const [state, setState] = useState({ status: "idle", items: [] });
  const debounced = useDebouncedValue(query, debounceMs);

  useEffect(() => {
    if (!open) return undefined;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, status: "loading" }));
    search(debounced.trim(), { signal: ctrl.signal, includeFinalized })
      .then((items) => {
        if (!ctrl.signal.aborted) setState({ status: "ok", items: sortEventsUpcomingFirst(items) });
      })
      .catch((error) => {
        if (!ctrl.signal.aborted && !isAbort(error)) setState({ status: "error", items: [] });
      });
    return () => ctrl.abort();
  }, [debounced, includeFinalized, open, search]);

  const pick = (event) => {
    onChange(event);
    setOpen(false);
    setQuery("");
    setActive(-1);
  };

  const onKeyDown = (e) => {
    const n = state.items.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (n ? (i + 1) % n : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (n ? (i <= 0 ? n - 1 : i - 1) : -1));
    } else if (e.key === "Enter") {
      // Never let Enter here submit the surrounding form or advance a wizard.
      e.preventDefault();
      if (open && active >= 0 && state.items[active]) pick(state.items[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    }
  };

  const listId = `${id}-list`;
  const past = value && isPastEvent(value);

  return (
    <div className="osb-field osb-event">
      {label && <label htmlFor={fieldId}>{label}</label>}
      {value && (
        <div className="osb-event__current">
          <span>{eventLabel(value)}</span>
          <button type="button" className="osb-btn osb-btn--secondary osb-btn--small" onClick={() => onChange(null)}>
            {clearLabel}
          </button>
        </div>
      )}
      {past && (
        <p className="osb-notice" role="status">
          A data deste evento já passou ({formatDateBR(value.event_date)}). Confira se é o evento certo.
        </p>
      )}
      <div className="osb-search">
        <input
          id={fieldId}
          type="search"
          className={`osb-input${invalid ? " is-invalid" : ""}`}
          aria-invalid={invalid || undefined}
          placeholder={value ? "Trocar evento: buscar pelo nome" : "Buscar evento pelo nome"}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${id}-opt-${active}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
        {open && (
          <div className="osb-search__panel">
            {state.status === "loading" && <p className="osb-muted osb-search__status">Buscando eventos…</p>}
            {state.status === "error" && (
              <p className="osb-error osb-search__status" role="alert">
                Não foi possível buscar eventos. Digite de novo para tentar.
              </p>
            )}
            {state.status === "ok" && state.items.length === 0 && (
              <p className="osb-muted osb-search__status">
                Nenhum evento encontrado{debounced.trim() ? ` para "${debounced.trim()}"` : ""}.
              </p>
            )}
            <ul id={listId} role="listbox" aria-label="Eventos encontrados" className={`osb-search__list${state.status === "loading" ? " is-stale" : ""}`}>
              {state.items.map((ev, index) => (
                <li
                  key={ev.id}
                  id={`${id}-opt-${index}`}
                  role="option"
                  aria-selected={index === active}
                  className={`osb-search__item${index === active ? " is-active" : ""}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(ev)}
                  onMouseEnter={() => setActive(index)}
                >
                  <span className="osb-search__title">{eventLabel(ev)}</span>
                  <span className={isPastEvent(ev) ? "osb-badge osb-badge--late" : "osb-badge osb-badge--info"}>
                    {isPastEvent(ev) ? "Já passou" : STATUS_LABELS[ev.status] || "Agendado"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {allowFinalized && (
        <label className="osb-check osb-event__finalized">
          <input type="checkbox" checked={includeFinalized} onChange={(e) => setIncludeFinalized(e.target.checked)} />
          Incluir eventos finalizados
        </label>
      )}
    </div>
  );
}
