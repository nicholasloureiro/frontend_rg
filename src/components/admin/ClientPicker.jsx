import { useEffect, useId, useState } from "react";
import { searchClients } from "../../services/clientLookupService";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";

// Picks a registered client, or keeps what was typed as a free name when
// `allowFreeName` (vouchers for someone without a cadastro).
const ClientPicker = ({ label = "Cliente", value, freeName, onPick, onFreeName, allowFreeName = false, error }) => {
  const id = useId();
  const [term, setTerm] = useState(freeName || "");
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("idle");
  const debounced = useDebouncedValue(term.trim(), 300);

  useEffect(() => {
    if (value || debounced.length < 2) {
      setResults([]);
      setStatus("idle");
      return undefined;
    }
    const controller = new AbortController();
    setStatus("loading");
    searchClients(debounced, { signal: controller.signal })
      .then((rows) => {
        setResults(rows);
        setStatus("done");
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.name === "AbortError") return;
        setResults([]);
        setStatus("error");
      });
    return () => controller.abort();
  }, [debounced, value]);

  if (value) {
    return (
      <div className="adm-field">
        <span className="adm-label">{label}</span>
        <div>
          <span className="adm-chip">
            <i className="bi bi-person" aria-hidden="true" /> {value.name}
            <button type="button" className="adm-btn adm-btn-sm adm-btn-danger" onClick={() => onPick(null)} aria-label={`Trocar cliente ${value.name}`}>
              Trocar
            </button>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={`adm-input ${error ? "has-error" : ""}`}
        type="search"
        autoComplete="off"
        placeholder="Buscar por nome ou CPF"
        value={term}
        onChange={(e) => {
          setTerm(e.target.value);
          if (allowFreeName) onFreeName?.(e.target.value);
        }}
        aria-describedby={`${id}-hint`}
      />
      <span id={`${id}-hint`} className="adm-hint">
        {status === "loading" && "Buscando…"}
        {status === "error" && "Não foi possível buscar clientes agora."}
        {status === "done" && results.length === 0 &&
          (allowFreeName ? "Nenhum cliente com esse nome. O voucher sai no nome digitado." : "Nenhum cliente encontrado.")}
        {status === "idle" && allowFreeName && "Escolha um cliente da lista ou deixe só o nome."}
      </span>
      {results.length > 0 && (
        <ul className="adm-suggest" aria-label="Clientes encontrados">
          {results.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(c);
                  setTerm("");
                  if (allowFreeName) onFreeName?.("");
                }}
              >
                {c.name}
                {c.cpf ? <span className="adm-hint"> · CPF {c.cpf}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <span className="adm-error">{error}</span>}
    </div>
  );
};

export default ClientPicker;
