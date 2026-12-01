import { useCallback, useEffect, useId, useState } from "react";
import { getRefusalReasons } from "../../services/osExtrasService";
import "./osb.css";

// Reason picker for "Recusar atendimento". Reasons are admin-managed
// (kind RECUSA); getRefusalReasons falls back to the legacy endpoint while the
// backend without service-orders/reasons/ is still deployed.
export default function RefusalReasonSelect({
  value,
  onChange,
  id,
  label = "Motivo da recusa",
  error,
  disabled = false,
}) {
  const autoId = useId();
  const selectId = id || autoId;
  const [state, setState] = useState({ status: "loading", items: [] });

  const load = useCallback(() => {
    setState({ status: "loading", items: [] });
    getRefusalReasons()
      .then((items) => setState({ status: "ok", items }))
      .catch(() => setState({ status: "error", items: [] }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const errorId = `${selectId}-err`;

  return (
    <div className="osb-field">
      <label htmlFor={selectId}>{label}</label>
      {state.status === "error" ? (
        <p className="osb-error" role="alert">
          Não foi possível carregar os motivos.{" "}
          <button type="button" className="osb-link" onClick={load}>
            Tentar novamente
          </button>
        </p>
      ) : (
        <select
          id={selectId}
          className={`osb-input${error ? " is-invalid" : ""}`}
          value={value ?? ""}
          // Not disabled while loading: a disabled select is skipped by the
          // dialog's first-field focus, which then lands on the text box.
          disabled={disabled}
          aria-busy={state.status === "loading" || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => {
            const reason = state.items.find((r) => String(r.id) === e.target.value) || null;
            onChange?.(reason ? reason.id : "", reason);
          }}
        >
          <option value="">{state.status === "loading" ? "Carregando motivos…" : "Escolha o motivo"}</option>
          {state.items.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
      {error && (
        <p id={errorId} className="osb-error">
          {error}
        </p>
      )}
    </div>
  );
}
