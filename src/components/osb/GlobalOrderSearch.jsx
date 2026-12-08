import { useId, useState } from "react";
import { useOrderSearch } from "../../hooks/useOrderSearch";
import { groupByTab, phaseLabel, tabForResult } from "../../utils/orderSearch";
import { formatDateBR } from "../../utils/dateTime";
import { capitalizeText } from "../../utils/capitalizeText";
import "./osb.css";

const badgeClass = (r) => {
  if (r.is_late || tabForResult(r) === "ATRASADO") return "osb-badge osb-badge--late";
  if (r.phase === "CANCELADA" || r.phase === "RECUSADA") return "osb-badge osb-badge--cancel";
  if (r.phase === "FINALIZADO") return "osb-badge osb-badge--done";
  return "osb-badge osb-badge--info";
};

// One search for every phase (K16): client name, CPF or OS number. The list
// is a combobox popup so arrows/Enter/Esc work without the mouse (K20).
// Picking a result (click or Enter) calls onSelect — the list uses it to show
// the OS in its tab; onOpen, when given, adds an "Abrir OS" link per result.
export default function GlobalOrderSearch({ onSelect, onOpen, onGoToTab, search, debounceMs = 350 }) {
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const { status, results, term, pending, retry } = useOrderSearch(query, {
    debounceMs,
    ...(search ? { search } : {}),
  });

  const showList = open && query.trim() !== "";
  const choose = (order) => {
    setOpen(false);
    setActive(-1);
    onSelect?.(order);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (results.length ? (i + 1) % results.length : -1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (results.length ? (i <= 0 ? results.length - 1 : i - 1) : -1));
    } else if (event.key === "Enter") {
      // Enter with nothing highlighted opens the first hit: typing "12" + Enter
      // goes straight to OS #12.
      const target = results[active >= 0 ? active : 0];
      if (showList && target && status === "ok" && !pending) {
        event.preventDefault();
        choose(target);
      }
    } else if (event.key === "Escape") {
      if (showList) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      } else if (query) {
        setQuery("");
      }
    }
  };

  const busy = status === "loading" || pending;
  let message = null;
  if (status === "short") message = "Digite ao menos 3 letras ou o nº da OS.";
  else if (status === "ok" && !pending && results.length === 0) message = `Nenhuma OS encontrada para "${term}".`;

  return (
    <div
      className="osb-search"
      role="search"
      onBlur={(e) => {
        // Close when focus leaves the whole search (Tab or a click elsewhere);
        // moving to the retry or tab buttons inside keeps it open.
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setOpen(false);
          setActive(-1);
        }
      }}
    >
      <label htmlFor={`${id}-input`} className="osb-visually-hidden">
        Buscar OS
      </label>
      <div className="osb-search__box">
        <i className="bi bi-search osb-search__icon" aria-hidden="true" />
        <input
          id={`${id}-input`}
          type="search"
          className="osb-input osb-search__input"
          placeholder="Buscar por cliente, CPF ou nº da OS"
          autoComplete="off"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      {showList && (
        <div className="osb-search__panel">
          <p className="osb-visually-hidden" aria-live="polite">
            {busy ? "Buscando…" : status === "ok" ? `${results.length} resultados` : ""}
          </p>
          {busy && <p className="osb-muted osb-search__status">Buscando…</p>}
          {message && <p className="osb-muted osb-search__status">{message}</p>}
          {status === "error" && (
            <p className="osb-error osb-search__status" role="alert">
              Não foi possível buscar.{" "}
              <button type="button" className="osb-link" onClick={retry}>
                Tentar novamente
              </button>
            </p>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label="Ordens de serviço encontradas"
            className={`osb-search__list${busy ? " is-stale" : ""}`}
          >
            {results.map((r, index) => (
              <li
                key={r.id}
                id={`${id}-opt-${index}`}
                role="option"
                aria-selected={index === active}
                className={`osb-search__item${index === active ? " is-active" : ""}${onOpen ? " osb-search__item--open" : ""}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(r)}
                onMouseEnter={() => setActive(index)}
              >
                <span className="osb-search__title">
                  OS #{r.id} · {capitalizeText(r.client?.name || "Cliente sem nome")}
                </span>
                <span className={badgeClass(r)}>{phaseLabel(tabForResult(r))}</span>
                <span className="osb-search__meta">
                  {r.event_name ? capitalizeText(r.event_name) : "Sem evento"}
                  {" · "}
                  {r.event_date ? `Evento ${formatDateBR(r.event_date)}` : `Atendimento ${formatDateBR(r.order_date)}`}
                </span>
                {onOpen && (
                  <button
                    type="button"
                    className="osb-link osb-search__open"
                    aria-label={`Abrir OS #${r.id}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => {
                      // The row itself shows the OS in its tab; this skips that.
                      e.stopPropagation();
                      setOpen(false);
                      setActive(-1);
                      onOpen(r);
                    }}
                  >
                    Abrir OS
                  </button>
                )}
              </li>
            ))}
          </ul>
          {onGoToTab && status === "ok" && results.length > 0 && (
            <div className="osb-search__tabs">
              <span className="osb-muted">Ver na aba:</span>
              {groupByTab(results).map((g) => (
                <button
                  key={g.tab}
                  type="button"
                  className="osb-btn osb-btn--secondary osb-btn--small"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    onGoToTab(g.tab, term);
                  }}
                >
                  {g.label} ({g.count})
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
