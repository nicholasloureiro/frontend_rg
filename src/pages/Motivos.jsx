import { useCallback, useEffect, useState } from "react";
import Header from "../components/Header";
import AccessRestricted from "../components/AccessRestricted";
import { useRole } from "../hooks/useRole";
import { listReasons, createReason, updateReason } from "../services/reasonService";
import { REASON_KINDS, moveReason, normalizeReasons, sortReasons, validateReasonName } from "../utils/reasons";
import { apiErrorMessage } from "../utils/apiError";
import { alertError, toastSuccess } from "../utils/swal";
import "../styles/AdminPages.css";

function ReasonRow({ reason, index, activeCount, onMove, onRename, onToggle, busy, all }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(reason.name);
  const [error, setError] = useState(null);
  const inputId = `reason-${reason.id}-name`;

  const save = async (e) => {
    e.preventDefault();
    const problem = validateReasonName(name, all, reason.id);
    if (problem) {
      setError(problem);
      return;
    }
    if (name.trim() === reason.name) {
      setEditing(false);
      return;
    }
    const ok = await onRename(reason, name.trim());
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <li className="adm-reason is-editing">
        <form onSubmit={save} className="adm-reason-edit">
          <label htmlFor={inputId} className="visually-hidden">
            Novo nome para {reason.name}
          </label>
          <input
            id={inputId}
            className={`adm-input ${error ? "has-error" : ""}`}
            value={name}
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setName(reason.name);
                setEditing(false);
              }
            }}
          />
          <button type="submit" className="adm-btn adm-btn-primary adm-btn-sm" disabled={busy}>
            Salvar
          </button>
          <button
            type="button"
            className="adm-btn adm-btn-secondary adm-btn-sm"
            onClick={() => {
              setName(reason.name);
              setEditing(false);
              setError(null);
            }}
          >
            Cancelar
          </button>
        </form>
        {error && <span className="adm-error">{error}</span>}
      </li>
    );
  }

  const active = reason.is_active;
  return (
    <li className={`adm-reason ${active ? "" : "is-inactive"}`}>
      <div className="adm-reason-order">
        {active ? (
          <>
            <button type="button" className="adm-btn adm-btn-icon" aria-label={`Subir ${reason.name}`} disabled={busy || index === 0} onClick={() => onMove(reason, -1)}>
              <i className="bi bi-arrow-up" aria-hidden="true" />
            </button>
            <button type="button" className="adm-btn adm-btn-icon" aria-label={`Descer ${reason.name}`} disabled={busy || index >= activeCount - 1} onClick={() => onMove(reason, 1)}>
              <i className="bi bi-arrow-down" aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
      <div className="adm-reason-name">
        <span>{reason.name}</span>
        {!active && <span className="adm-status is-muted">Inativo</span>}
      </div>
      <div className="adm-reason-actions">
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => setEditing(true)} disabled={busy}>
          Renomear
        </button>
        <button type="button" className={`adm-btn adm-btn-sm ${active ? "adm-btn-danger" : "adm-btn-secondary"}`} onClick={() => onToggle(reason)} disabled={busy}>
          {active ? "Desativar" : "Reativar"}
        </button>
      </div>
    </li>
  );
}

function ReasonList({ kind }) {
  const [list, setList] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [newName, setNewName] = useState("");
  const [newError, setNewError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const titleId = `motivos-${kind.value}`;

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => (s === "done" ? "refreshing" : "loading"));
    listReasons(kind.value, { signal: controller.signal })
      .then((res) => {
        setList(sortReasons(normalizeReasons(res)));
        setState("done");
        setError(null);
      })
      .catch((err) => {
        if (err?.name === "CanceledError" || err?.name === "AbortError") return;
        setError(apiErrorMessage(err, "Não foi possível carregar os motivos."));
        setState("error");
      });
    return () => controller.abort();
  }, [kind.value, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const active = list.filter((r) => r.is_active);
  const inactive = list.filter((r) => !r.is_active);

  const add = async (e) => {
    e.preventDefault();
    const problem = validateReasonName(newName, list);
    if (problem) {
      setNewError(problem);
      return;
    }
    setBusy(true);
    try {
      const created = await createReason({ name: newName.trim(), kind: kind.value, sort_order: active.length });
      setNewName("");
      toastSuccess(`Motivo "${created?.name || newName.trim()}" adicionado`);
      reload();
    } catch (err) {
      setNewError(apiErrorMessage(err, "Não foi possível adicionar. Tente de novo."));
    } finally {
      setBusy(false);
    }
  };

  const onMove = async (reason, dir) => {
    const { list: moved, changed } = moveReason(active, reason.id, dir);
    if (!changed.length) return;
    // Optimistic: the row moves at once. A swap is two PATCHes, so a failure
    // may leave the server half-swapped; reloading shows what it really has
    // instead of restoring a local order that may no longer be true.
    setList([...moved, ...inactive]);
    setBusy(true);
    try {
      await Promise.all(changed.map((c) => updateReason(c.id, { sort_order: c.sort_order })));
    } catch (err) {
      reload();
      alertError("Não foi possível mudar a ordem", apiErrorMessage(err, "A lista foi recarregada com a ordem salva no servidor."));
    } finally {
      setBusy(false);
    }
  };

  const onRename = async (reason, name) => {
    setBusy(true);
    try {
      await updateReason(reason.id, { name });
      setList((l) => l.map((r) => (r.id === reason.id ? { ...r, name } : r)));
      return true;
    } catch (err) {
      alertError("Não foi possível renomear", apiErrorMessage(err, "Tente de novo."));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onToggle = async (reason) => {
    setBusy(true);
    try {
      const patch = reason.is_active ? { is_active: false } : { is_active: true, sort_order: active.length };
      await updateReason(reason.id, patch);
      toastSuccess(reason.is_active ? `"${reason.name}" desativado` : `"${reason.name}" reativado`);
      reload();
    } catch (err) {
      alertError("Não foi possível alterar o motivo", apiErrorMessage(err, "Tente de novo."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="adm-card" aria-labelledby={titleId} aria-busy={state === "loading" || state === "refreshing"}>
      <h2 id={titleId} className="adm-card-title" style={{ marginBottom: 2 }}>
        {kind.label}
      </h2>
      <p className="adm-sub" style={{ marginBottom: 12 }}>
        {kind.hint}
      </p>

      <form onSubmit={add} className="adm-reason-add" noValidate>
        <div className="adm-field" style={{ flex: 1 }}>
          <label htmlFor={`${titleId}-new`} className="visually-hidden">
            Novo motivo em {kind.label}
          </label>
          <input
            id={`${titleId}-new`}
            className={`adm-input ${newError ? "has-error" : ""}`}
            placeholder="Novo motivo"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value);
              setNewError(null);
            }}
          />
          {newError && <span className="adm-error">{newError}</span>}
        </div>
        <button type="submit" className="adm-btn adm-btn-secondary" disabled={busy || state === "error"}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> Adicionar
        </button>
      </form>

      {state === "loading" ? (
        <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="adm-skeleton" style={{ height: 36 }} />
          ))}
        </div>
      ) : state === "error" ? (
        <div className="adm-banner" role="alert" style={{ marginTop: 12 }}>
          <span>{error}</span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      ) : list.length === 0 ? (
        <p className="adm-sub" style={{ marginTop: 12 }}>
          Nenhum motivo ainda. Adicione o primeiro acima.
        </p>
      ) : (
        <ol className="adm-reasons" aria-label={`Motivos de ${kind.label}`}>
          {active.map((r, i) => (
            <ReasonRow key={r.id} reason={r} index={i} activeCount={active.length} onMove={onMove} onRename={onRename} onToggle={onToggle} busy={busy} all={list} />
          ))}
          {inactive.map((r, i) => (
            <ReasonRow key={r.id} reason={r} index={i} activeCount={0} onMove={onMove} onRename={onRename} onToggle={onToggle} busy={busy} all={list} />
          ))}
        </ol>
      )}
    </section>
  );
}

export default function Motivos() {
  const { isAdmin, isLoading } = useRole();
  if (isLoading) return null;
  if (!isAdmin) return <AccessRestricted title="Motivos" />;
  return (
    <div className="adm">
      <Header nomeHeader="Motivos" />
      <div className="adm-page">
        <p className="adm-sub">
          <i className="bi bi-info-circle" aria-hidden="true" /> Motivos não são apagados porque OS antigas e relatórios continuam usando o nome; desative para tirar da lista de escolha.
        </p>
        <div className="adm-grid-2">
          {REASON_KINDS.map((k) => (
            <ReasonList key={k.value} kind={k} />
          ))}
        </div>
      </div>
    </div>
  );
}
