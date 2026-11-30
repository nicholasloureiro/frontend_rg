import { useCallback, useEffect, useState } from "react";
import Header from "../components/Header";
import AccessRestricted from "../components/AccessRestricted";
import FormDialog from "../components/admin/FormDialog";
import ContractText from "../components/contract/ContractText";
import { useRole } from "../hooks/useRole";
import { useLeaveGuard } from "../hooks/useLeaveGuard";
import { getCurrentContract, listContractVersions, getContract, createContractVersion } from "../services/contractService";
import {
  buildContractPayload,
  draftChanged,
  draftFromContract,
  moveItem,
  normalizeContract,
  normalizeContractList,
  parseStoredDraft,
  serializeStoredDraft,
  validateContractDraft,
} from "../utils/contract";
import { formatDateBR } from "../utils/dateTime";
import { apiErrorMessage } from "../utils/apiError";
import { confirmAction, confirmDestructive, toastSuccess, alertError } from "../utils/swal";
import "../styles/AdminPages.css";

const isAbort = (err) => err?.name === "CanceledError" || err?.name === "AbortError";

function ItemControls({ label, index, count, onMove, onRemove }) {
  return (
    <div className="adm-item-controls">
      <button type="button" className="adm-btn adm-btn-icon" aria-label={`Subir ${label}`} disabled={index === 0} onClick={() => onMove(index, -1)}>
        <i className="bi bi-arrow-up" aria-hidden="true" />
      </button>
      <button type="button" className="adm-btn adm-btn-icon" aria-label={`Descer ${label}`} disabled={index === count - 1} onClick={() => onMove(index, 1)}>
        <i className="bi bi-arrow-down" aria-hidden="true" />
      </button>
      <button type="button" className="adm-btn adm-btn-danger adm-btn-sm" onClick={() => onRemove(index)}>
        Remover
      </button>
    </div>
  );
}

const DRAFT_KEY = "rg.contrato.rascunho";

// Storage can throw (private window, blocked site data); the editor must keep
// working without it, it just can't recover a draft after a back-button exit.
const readStoredDraft = (contract) => {
  try {
    return parseStoredDraft(window.sessionStorage.getItem(DRAFT_KEY), contract);
  } catch {
    return null;
  }
};
const writeStoredDraft = (draft, contract) => {
  try {
    if (draft) window.sessionStorage.setItem(DRAFT_KEY, serializeStoredDraft(draft, contract));
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* sem armazenamento: segue sem rascunho guardado */
  }
};

const confirmLeaveEditor = async () => {
  const ok = await confirmDestructive({
    title: "Sair sem salvar o contrato?",
    text: "As alterações ainda não viraram uma nova versão. Se sair agora, elas se perdem.",
    confirmText: "Sair e descartar",
    cancelText: "Continuar editando",
  });
  if (ok) writeStoredDraft(null);
  return ok;
};

function ContractEditor({ current, onCancel, onSaved }) {
  const [restored] = useState(() => readStoredDraft(current));
  const [draft, setDraft] = useState(() => restored || draftFromContract(current));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const dirty = draftChanged(draft, current);
  const nextVersion = Number(current?.version) ? Number(current.version) + 1 : null;

  // Leaving mid-edit would silently lose a long clause rewrite (K26): links
  // and tab close ask first, and the draft is kept for the back button.
  useLeaveGuard(dirty && !busy, confirmLeaveEditor);
  useEffect(() => {
    writeStoredDraft(dirty ? draft : null, current);
  }, [draft, dirty, current]);

  const setClause = (i, key, value) =>
    setDraft((d) => ({ ...d, clauses: d.clauses.map((c, j) => (j === i ? { ...c, [key]: value } : c)) }));
  const setDeclaration = (i, value) =>
    setDraft((d) => ({ ...d, declarations: d.declarations.map((x, j) => (j === i ? value : x)) }));

  const save = async () => {
    const { valid, errors: found } = validateContractDraft(draft);
    setErrors(found);
    if (!valid) return;
    const ok = await confirmAction({
      title: nextVersion ? `Salvar como versão ${nextVersion}?` : "Salvar nova versão?",
      html: "Novas OS passam a usar este texto.<br/><b>As OS existentes continuam com a versão em que foram feitas</b>; para mudar uma OS, use “atualizar para a versão atual” no contrato dela.",
      confirmText: "Salvar nova versão",
      cancelText: "Continuar editando",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const saved = await createContractVersion(buildContractPayload(draft));
      writeStoredDraft(null);
      onSaved(saved);
    } catch (err) {
      alertError("Não foi possível salvar o contrato", apiErrorMessage(err, "Suas alterações continuam aqui — tente de novo."));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    if (dirty) {
      const ok = await confirmAction({
        title: "Descartar as alterações?",
        text: "O texto volta a ser o da versão atual.",
        confirmText: "Descartar alterações",
        cancelText: "Continuar editando",
      });
      if (!ok) return;
    }
    writeStoredDraft(null);
    onCancel();
  };

  const errorCount =
    (errors.title ? 1 : 0) +
    (errors.form ? 1 : 0) +
    (errors.clauses || []).filter(Boolean).length +
    (errors.declarations || []).filter(Boolean).length;

  return (
    <div className="adm-contract-grid">
      <section className="adm-card adm-contract-editor" aria-label="Editor do contrato">
        {restored && (
          <p className="adm-banner is-info" role="status">
            Recuperamos as alterações que você não tinha salvado. Revise e salve, ou descarte.
          </p>
        )}
        <div className="adm-field">
          <label htmlFor="ct-title">Título do contrato</label>
          <input
            id="ct-title"
            className={`adm-input ${errors.title ? "has-error" : ""}`}
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          />
          {errors.title && <span className="adm-error">{errors.title}</span>}
        </div>

        <h2 className="adm-card-title adm-contract-heading">Cláusulas</h2>
        {errors.form && <span className="adm-error">{errors.form}</span>}
        <ol className="adm-contract-items">
          {draft.clauses.map((c, i) => {
            const e = errors.clauses?.[i] || {};
            return (
              <li key={i} className="adm-contract-item">
                <div className="adm-contract-item-head">
                  <span className="adm-label">Cláusula {i + 1}</span>
                  <ItemControls
                    label={`cláusula ${i + 1}`}
                    index={i}
                    count={draft.clauses.length}
                    onMove={(idx, dir) => setDraft((d) => ({ ...d, clauses: moveItem(d.clauses, idx, dir) }))}
                    onRemove={(idx) => setDraft((d) => ({ ...d, clauses: d.clauses.filter((_, j) => j !== idx) }))}
                  />
                </div>
                <div className="adm-field">
                  <label htmlFor={`ct-c${i}-t`}>Título</label>
                  <input id={`ct-c${i}-t`} className={`adm-input ${e.titulo ? "has-error" : ""}`} value={c.titulo} onChange={(ev) => setClause(i, "titulo", ev.target.value)} />
                  {e.titulo && <span className="adm-error">{e.titulo}</span>}
                </div>
                <div className="adm-field">
                  <label htmlFor={`ct-c${i}-x`}>Texto</label>
                  <textarea
                    id={`ct-c${i}-x`}
                    className={`adm-textarea ${e.texto ? "has-error" : ""}`}
                    rows={Math.min(12, Math.max(3, Math.ceil(c.texto.length / 70) + (c.texto.match(/\n/g) || []).length))}
                    value={c.texto}
                    onChange={(ev) => setClause(i, "texto", ev.target.value)}
                  />
                  {e.texto ? <span className="adm-error">{e.texto}</span> : null}
                </div>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="adm-btn adm-btn-secondary"
          onClick={() => setDraft((d) => ({ ...d, clauses: [...d.clauses, { titulo: `CLÁUSULA ${d.clauses.length + 1}a – `, texto: "" }] }))}
        >
          <i className="bi bi-plus-lg" aria-hidden="true" /> Adicionar cláusula
        </button>

        <h2 className="adm-card-title adm-contract-heading">Declarações</h2>
        <p className="adm-hint" style={{ marginTop: -8 }}>
          Cada declaração sai com a sua própria linha “Assinatura”.
        </p>
        <ol className="adm-contract-items">
          {draft.declarations.map((d, i) => {
            const e = errors.declarations?.[i];
            return (
              <li key={i} className="adm-contract-item">
                <div className="adm-contract-item-head">
                  <label className="adm-label" htmlFor={`ct-d${i}`}>
                    Declaração {i + 1}
                  </label>
                  <ItemControls
                    label={`declaração ${i + 1}`}
                    index={i}
                    count={draft.declarations.length}
                    onMove={(idx, dir) => setDraft((x) => ({ ...x, declarations: moveItem(x.declarations, idx, dir) }))}
                    onRemove={(idx) => setDraft((x) => ({ ...x, declarations: x.declarations.filter((_, j) => j !== idx) }))}
                  />
                </div>
                <textarea id={`ct-d${i}`} rows={Math.min(6, Math.max(2, Math.ceil(d.length / 60)))} className={`adm-textarea ${e ? "has-error" : ""}`} style={{ minHeight: 64 }} value={d} onChange={(ev) => setDeclaration(i, ev.target.value)} />
                {e && <span className="adm-error">{e}</span>}
              </li>
            );
          })}
        </ol>
        <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setDraft((d) => ({ ...d, declarations: [...d.declarations, ""] }))}>
          <i className="bi bi-plus-lg" aria-hidden="true" /> Adicionar declaração
        </button>

        <div className="adm-contract-footer">
          {errorCount > 0 && (
            <span className="adm-error" role="alert">
              {errorCount === 1 ? "Corrija o campo marcado." : `Corrija os ${errorCount} campos marcados.`}
            </span>
          )}
          {!dirty && errorCount === 0 && <span className="adm-hint">Nenhuma alteração ainda.</span>}
          <span className="adm-spacer" />
          <button type="button" className="adm-btn adm-btn-secondary" onClick={discard} disabled={busy}>
            {dirty ? "Descartar alterações" : "Voltar"}
          </button>
          <button type="button" className="adm-btn adm-btn-primary" onClick={save} disabled={busy || !dirty}>
            {busy ? "Salvando…" : nextVersion ? `Salvar nova versão (${nextVersion})` : "Salvar nova versão"}
          </button>
        </div>
      </section>

      <section className="adm-card adm-contract-preview" aria-label="Prévia do contrato">
        <h2 className="adm-card-title">Prévia</h2>
        <ContractText contract={draft} />
      </section>
    </div>
  );
}

function VersionDialog({ version, onClose }) {
  const [full, setFull] = useState(null);
  const [state, setState] = useState("idle");

  useEffect(() => {
    if (!version) return undefined;
    if (version.clauses.length) {
      setFull(version);
      setState("done");
      return undefined;
    }
    // The list may come without the text; fetch the version itself.
    const controller = new AbortController();
    setState("loading");
    getContract(version.id, { signal: controller.signal })
      .then((res) => {
        const c = normalizeContract(res);
        setFull(c);
        setState(c ? "done" : "error");
      })
      .catch((err) => {
        if (!isAbort(err)) setState("error");
      });
    return () => controller.abort();
  }, [version]);

  return (
    <FormDialog show={Boolean(version)} title={version ? `Contrato versão ${version.version ?? "—"}` : ""} onClose={onClose}>
      {state === "loading" && <p className="adm-sub">Carregando…</p>}
      {state === "error" && <p className="adm-sub">Texto desta versão indisponível.</p>}
      {state === "done" && full && <ContractText contract={full} />}
      <div className="adm-form-actions" style={{ marginTop: 16 }}>
        <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose}>
          Fechar
        </button>
      </div>
    </FormDialog>
  );
}

function ContratoContent() {
  const [current, setCurrent] = useState(null);
  const [currentState, setCurrentState] = useState("loading");
  const [currentError, setCurrentError] = useState(null);
  const [versions, setVersions] = useState(null);
  const [versionsState, setVersionsState] = useState("loading");
  const [editing, setEditing] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setCurrentState("loading");
    getCurrentContract({ signal: controller.signal })
      .then((res) => {
        const c = normalizeContract(res);
        setCurrent(c);
        // Came back (e.g. browser back) with unsaved edits: reopen them.
        if (c && readStoredDraft(c)) setEditing(true);
        setCurrentState(c ? "done" : "error");
        setCurrentError(c ? null : "O servidor não enviou um contrato válido.");
      })
      .catch((err) => {
        if (isAbort(err)) return;
        // 404 = no version in use yet (backend: "Nenhum modelo de contrato
        // vigente."); that's a starting point, not a failure.
        if (err?.response?.status === 404) {
          setCurrent(null);
          setCurrentState("none");
          if (readStoredDraft(null)) setEditing(true);
          return;
        }
        setCurrentError(apiErrorMessage(err, "Não foi possível carregar o contrato atual."));
        setCurrentState("error");
      });
    setVersionsState("loading");
    listContractVersions({ signal: controller.signal })
      .then((res) => {
        setVersions(normalizeContractList(res));
        setVersionsState("done");
      })
      .catch((err) => {
        if (!isAbort(err)) setVersionsState("error");
      });
    return () => controller.abort();
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const meta = current
    ? [
        current.version ? `Versão ${current.version}` : null,
        current.dateCreated ? `desde ${formatDateBR(current.dateCreated)}` : null,
        current.createdBy ? `por ${current.createdBy}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <div className="adm-page">
      <section className="adm-card adm-contract-top">
        <div>
          <h2 className="adm-card-title" style={{ marginBottom: 2 }}>
            {editing ? "Editando o contrato" : "Contrato em uso"}
          </h2>
          <p className="adm-sub">
            {currentState === "loading"
              ? "Carregando…"
              : current
                ? meta
                : currentState === "none"
                  ? "Nenhuma versão em uso ainda"
                  : "Contrato indisponível"}
          </p>
        </div>
        {!editing && current && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing(true)}>
            <i className="bi bi-pencil" aria-hidden="true" /> Editar contrato
          </button>
        )}
        {!editing && currentState === "none" && (
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setEditing(true)}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Criar o contrato
          </button>
        )}
      </section>

      {currentState === "error" && (
        <div className="adm-banner" role="alert">
          <span>{currentError}</span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      )}

      {editing && (current || currentState === "none") ? (
        <ContractEditor
          current={current}
          onCancel={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            const v = saved?.version;
            toastSuccess(v ? `Versão ${v} salva e em uso` : "Nova versão salva e em uso");
            reload();
          }}
        />
      ) : (
        <div className="adm-contract-grid is-reading">
          <section className="adm-card adm-contract-preview" aria-label="Texto do contrato em uso" aria-busy={currentState === "loading"}>
            {currentState === "loading" ? (
              <div style={{ display: "grid", gap: 10 }}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="adm-skeleton" />
                ))}
              </div>
            ) : current ? (
              <ContractText contract={current} />
            ) : currentState === "none" ? (
              <p className="adm-sub">Ainda não há contrato em uso. Use “Criar o contrato” para escrever a primeira versão; as novas OS passam a usá-la.</p>
            ) : (
              <p className="adm-sub">O texto aparece aqui quando o servidor responder.</p>
            )}
          </section>

          <section className="adm-card" aria-labelledby="ct-history">
            <h2 id="ct-history" className="adm-card-title">
              Histórico de versões
            </h2>
            {versionsState === "loading" ? (
              <div className="adm-skeleton" />
            ) : versionsState === "error" ? (
              <p className="adm-sub">Histórico indisponível.</p>
            ) : versions.length === 0 ? (
              <p className="adm-sub">Nenhuma versão anterior.</p>
            ) : (
              <ul className="adm-versions">
                {versions.map((v) => {
                  const isCurrent = v.isCurrent || (current && v.id === current.id);
                  return (
                    <li key={v.id ?? v.version}>
                      <div>
                        <strong>Versão {v.version ?? "—"}</strong>
                        {isCurrent && (
                          <span className="adm-status is-accent" style={{ marginLeft: 8 }}>
                            em uso
                          </span>
                        )}
                        <div className="adm-hint">
                          {[v.dateCreated ? formatDateBR(v.dateCreated) : null, v.createdBy].filter(Boolean).join(" · ") || "—"}
                        </div>
                      </div>
                      <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => setViewing(v)} aria-label={`Ver texto da versão ${v.version ?? ""}`}>
                        Ver texto
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      <VersionDialog version={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

export default function Contrato() {
  const { isAdmin, isLoading } = useRole();
  if (isLoading) return null;
  if (!isAdmin) return <AccessRestricted title="Contrato" />;
  return (
    <div className="adm">
      <Header nomeHeader="Contrato" />
      <ContratoContent />
    </div>
  );
}
