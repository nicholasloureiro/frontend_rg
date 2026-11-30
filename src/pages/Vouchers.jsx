import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import AccessRestricted from "../components/AccessRestricted";
import FormDialog from "../components/admin/FormDialog";
import Pager from "../components/admin/Pager";
import ClientPicker from "../components/admin/ClientPicker";
import { useRole } from "../hooks/useRole";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { listVouchers, createVoucher, voidVoucher } from "../services/voucherService";
import {
  VOUCHER_ORIGINS,
  VOUCHER_STATUS_FILTERS,
  addMonthsIso,
  buildVoucherPayload,
  normalizeVoucherList,
  onlyBalanceAllowed,
  originLabel,
  validateVoucherForm,
  voucherListParams,
  voucherState,
} from "../utils/vouchers";
import { formatDateBR, todaySaoPaulo } from "../utils/dateTime";
import { moneyOrDash, formatBRL } from "../utils/adminFormat";
import { toNumber } from "../utils/money";
import { apiErrorMessage } from "../utils/apiError";
import { confirmDestructive, toastSuccess, alertError, escapeHtml } from "../utils/swal";
import "../styles/AdminPages.css";

const PAGE_SIZE = 20;
const isAbort = (err) => err?.name === "CanceledError" || err?.name === "AbortError";

const emptyForm = (today) => ({
  client: null,
  clientName: "",
  amount: "",
  origin: "MANUAL",
  expiresAt: addMonthsIso(today, 12),
  notes: "",
});

function NewVoucherDialog({ show, onClose, onCreated }) {
  const today = todaySaoPaulo();
  const [form, setForm] = useState(() => emptyForm(today));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show) {
      setForm(emptyForm(todaySaoPaulo()));
      setErrors({});
    }
  }, [show]);

  const set = (key) => (e) => {
    const value = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((er) => ({ ...er, [key]: undefined, submit: undefined }));
  };

  const amountPreview = String(form.amount).trim() ? formatBRL(form.amount) : null;

  const submit = async (e) => {
    e.preventDefault();
    const found = validateVoucherForm(form, today);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const created = await createVoucher(buildVoucherPayload(form));
      onCreated(created);
    } catch (err) {
      setErrors({ submit: apiErrorMessage(err, "Não foi possível criar o voucher. Seus dados continuam aqui — tente de novo.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormDialog show={show} title="Novo voucher" onClose={onClose} busy={busy}>
      <form className="adm-form" onSubmit={submit} noValidate>
        <ClientPicker
          label="Cliente *"
          value={form.client}
          freeName={form.clientName}
          allowFreeName
          onPick={(c) => {
            setForm((f) => ({ ...f, client: c }));
            setErrors((er) => ({ ...er, client: undefined }));
          }}
          onFreeName={(name) => {
            setForm((f) => ({ ...f, clientName: name }));
            setErrors((er) => ({ ...er, client: undefined }));
          }}
          error={errors.client}
        />
        <div className="adm-form-row">
          <div className="adm-field">
            <label htmlFor="voucher-amount">Valor *</label>
            <input
              id="voucher-amount"
              className={`adm-input ${errors.amount ? "has-error" : ""}`}
              inputMode="decimal"
              placeholder="Ex.: 150,00"
              value={form.amount}
              onChange={set("amount")}
            />
            {errors.amount ? <span className="adm-error">{errors.amount}</span> : amountPreview && <span className="adm-hint">{amountPreview}</span>}
          </div>
          <div className="adm-field">
            <label htmlFor="voucher-expiry">Validade</label>
            <input
              id="voucher-expiry"
              type="date"
              className={`adm-input ${errors.expiresAt ? "has-error" : ""}`}
              value={form.expiresAt}
              min={today}
              onChange={set("expiresAt")}
            />
            {errors.expiresAt ? <span className="adm-error">{errors.expiresAt}</span> : <span className="adm-hint">Padrão: 12 meses a partir de hoje.</span>}
          </div>
        </div>
        <fieldset className="adm-field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="adm-label">Origem</legend>
          <div className="adm-segmented">
            {VOUCHER_ORIGINS.map((o) => (
              <label key={o.value}>
                <input type="radio" name="voucher-origin" value={o.value} checked={form.origin === o.value} onChange={set("origin")} />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
          {errors.origin && <span className="adm-error">{errors.origin}</span>}
        </fieldset>
        <div className="adm-field">
          <label htmlFor="voucher-notes">Observação</label>
          <textarea id="voucher-notes" className="adm-textarea" rows={3} value={form.notes} onChange={set("notes")} placeholder="Ex.: paletó com defeito na OS 1234" />
        </div>
        {errors.submit && (
          <div className="adm-banner" role="alert">
            {errors.submit}
          </div>
        )}
        <div className="adm-form-actions">
          <button type="button" className="adm-btn adm-btn-secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="adm-btn adm-btn-primary" disabled={busy}>
            {busy ? "Criando…" : amountPreview ? `Criar voucher de ${amountPreview}` : "Criar voucher"}
          </button>
        </div>
      </form>
    </FormDialog>
  );
}

function ValidityCell({ voucher, state }) {
  if (!voucher.expires_at) return <span className="adm-dash">—</span>;
  // Expired shows as the alert-coloured date plus the word "Expirado" in
  // Situação; repeating the word here doubled the noise (K07).
  return (
    <span className={`adm-nowrap ${state.key === "expirado" ? "adm-expired" : ""}`}>
      {state.key === "expirado" && <i className="bi bi-exclamation-circle" aria-hidden="true" />} {formatDateBR(voucher.expires_at)}
      {state.key === "expirado" && <span className="visually-hidden"> (expirado)</span>}
    </span>
  );
}

function UsageDetail({ voucher }) {
  const usages = Array.isArray(voucher.usages) ? voucher.usages : null;
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div>
        <span className="adm-label">Origem: </span>
        {originLabel(voucher.origin)}
        {voucher.notes ? (
          <>
            {" · "}
            <span className="adm-label">Observação: </span>
            <span style={{ whiteSpace: "pre-line" }}>{voucher.notes}</span>
          </>
        ) : null}
      </div>
      {usages === null ? (
        <span className="adm-hint">Usos indisponíveis.</span>
      ) : usages.length === 0 ? (
        <span className="adm-hint">Ainda não foi usado em nenhuma OS.</span>
      ) : (
        <ul style={{ margin: 0, paddingLeft: 18 }} aria-label={`Usos do voucher ${voucher.code}`}>
          {usages.map((u, i) => (
            <li key={`${u.order_id}-${i}`}>
              {formatDateBR(u.date)} · {moneyOrDash(u.amount)} na{" "}
              {u.order_id ? (
                <Link className="adm-link" to={`/ordens/${u.order_id}`}>
                  OS #{u.order_id}
                </Link>
              ) : (
                "OS removida"
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function VouchersContent() {
  const today = todaySaoPaulo();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [onlyBalance, setOnlyBalance] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const firstFilter = useRef(true);

  // Any filter change goes back to page 1, otherwise "página 3" of a short
  // result looks empty.
  useEffect(() => {
    if (firstFilter.current) {
      firstFilter.current = false;
      return;
    }
    setPage(1);
  }, [debouncedSearch, status, onlyBalance]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listVouchers(
      voucherListParams({ search: debouncedSearch, status, onlyBalance, page, pageSize: PAGE_SIZE }),
      { signal: controller.signal }
    )
      .then((res) => {
        setData(normalizeVoucherList(res));
        setError(null);
      })
      .catch((err) => {
        if (isAbort(err)) return;
        setError(apiErrorMessage(err, "Não foi possível carregar os vouchers."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [debouncedSearch, status, onlyBalance, page, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const rows = data?.rows || [];
  const balanceAllowed = onlyBalanceAllowed(status);
  const balanceActive = onlyBalance && balanceAllowed;

  const onVoid = async (v) => {
    const who = v.client?.name || v.client_name || "cliente sem cadastro";
    const ok = await confirmDestructive({
      title: `Cancelar o voucher ${v.code}?`,
      html: `Voucher de <b>${escapeHtml(who)}</b> com saldo de <b>${moneyOrDash(v.balance)}</b>.<br/>O saldo deixa de poder ser usado em pagamentos. Os usos já feitos continuam nas OS.`,
      confirmText: "Cancelar voucher",
      cancelText: "Manter voucher",
    });
    if (!ok) return;
    try {
      await voidVoucher(v.id);
      toastSuccess(`Voucher ${v.code} cancelado`);
      reload();
    } catch (err) {
      alertError("Não foi possível cancelar o voucher", apiErrorMessage(err, "Tente de novo em instantes."));
    }
  };

  const totals = data?.totals;

  return (
    <div className="adm-page">
      <section className="adm-card" aria-label="Filtros">
        <div className="adm-toolbar">
          <div className="adm-field adm-search">
            <label htmlFor="voucher-search">Buscar</label>
            <input
              id="voucher-search"
              type="search"
              className="adm-input"
              placeholder="Buscar por cliente ou código"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="adm-field">
            <label htmlFor="voucher-status">Situação</label>
            <select id="voucher-status" className="adm-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              {VOUCHER_STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <label className="adm-check">
            <input
              type="checkbox"
              checked={balanceActive}
              disabled={!balanceAllowed}
              title={balanceAllowed ? undefined : "Vouchers utilizados ou cancelados não têm saldo para usar"}
              onChange={(e) => setOnlyBalance(e.target.checked)}
            />
            Somente com saldo
          </label>
          <span className="adm-spacer" />
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setShowNew(true)}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Novo voucher
          </button>
        </div>
      </section>

      <section className="adm-totals" aria-label="Totais" aria-busy={loading}>
        {[
          ["Emitido", "emitido"],
          ["Utilizado", "utilizado"],
          ["Saldo", "saldo"],
        ].map(([label, key]) => (
          <div className="adm-total" key={key}>
            <div className="adm-total-label">{label}</div>
            {totals ? (
              <div className={`adm-total-value ${loading ? "adm-busy" : ""}`}>{formatBRL(totals[key])}</div>
            ) : (
              <div className="adm-total-value is-muted">{loading && !data ? "…" : "indisponível"}</div>
            )}
          </div>
        ))}
      </section>

      {error && (
        <div className="adm-banner" role="alert">
          <span>{data ? `${error} Mostrando a última lista carregada.` : error}</span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      )}

      {(data || loading) && (
      <section className="adm-card" aria-label="Lista de vouchers" aria-busy={loading}>
        {!data && loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="adm-skeleton" />
            ))}
          </div>
        ) : !data ? null : rows.length === 0 ? (
          <div className="adm-empty">
            <i className="bi bi-ticket-perforated" aria-hidden="true" />
            <p className="adm-empty-title">Nenhum voucher encontrado</p>
            <p>
              {debouncedSearch || status || balanceActive
                ? "Tente outra busca ou limpe os filtros."
                : "Vouchers aparecem aqui quando uma OS é cancelada ou quando você cria um."}
            </p>
            {debouncedSearch || status || balanceActive ? (
              <button
                type="button"
                className="adm-btn adm-btn-secondary"
                onClick={() => {
                  setSearch("");
                  setStatus("");
                  setOnlyBalance(false);
                }}
              >
                Limpar filtros
              </button>
            ) : (
              <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setShowNew(true)}>
                Novo voucher
              </button>
            )}
          </div>
        ) : (
          <div className={`adm-table-wrap ${loading ? "adm-busy" : ""}`}>
            <table className="adm-table is-stackable">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>OS de origem</th>
                  <th className="num">Valor</th>
                  <th className="num">Utilizado</th>
                  <th className="num">Saldo</th>
                  <th>Validade</th>
                  <th>Situação</th>
                  <th className="adm-actions">
                    <span className="visually-hidden">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((v) => {
                  const state = voucherState(v, today);
                  const open = openId === v.id;
                  const who = v.client?.name || v.client_name;
                  const used = v.used ?? (v.amount !== undefined && v.balance !== undefined ? toNumber(v.amount) - toNumber(v.balance) : null);
                  return (
                    <Fragment key={v.id}>
                      <tr className={state.key === "cancelado" ? "is-dim" : ""}>
                        <td data-label="Data" className="adm-nowrap">{formatDateBR(v.date_created)}</td>
                        <td data-label="Código">
                          <span className="adm-code">{v.code || "—"}</span>
                        </td>
                        <td data-label="Cliente" className="is-primary adm-name">
                          {who ? (
                            v.client?.id ? (
                              <Link className="adm-link" to={`/clientes/${v.client.id}/historico`}>
                                {who}
                              </Link>
                            ) : (
                              who
                            )
                          ) : (
                            <span className="adm-dash">—</span>
                          )}
                        </td>
                        <td data-label="OS de origem">
                          {v.origin_order_id ? (
                            <Link className="adm-link" to={`/ordens/${v.origin_order_id}`} aria-label={`Abrir OS de origem #${v.origin_order_id}`}>
                              OS #{v.origin_order_id}
                            </Link>
                          ) : (
                            <span className="adm-dash" title={originLabel(v.origin)}>
                              {v.origin === "CREDITO_LOJA" ? "Crédito da loja" : originLabel(v.origin)}
                            </span>
                          )}
                        </td>
                        <td data-label="Valor" className="num">
                          {moneyOrDash(v.amount)}
                        </td>
                        <td data-label="Utilizado" className="num">
                          {moneyOrDash(used)}
                        </td>
                        <td data-label="Saldo" className="num">
                          <strong>{moneyOrDash(v.balance)}</strong>
                        </td>
                        <td data-label="Validade">
                          <ValidityCell voucher={v} state={state} />
                        </td>
                        <td data-label="Situação">
                          <span className={`adm-status is-${state.tone}`}>{state.label}</span>
                        </td>
                        <td className="adm-actions">
                          <div className="adm-row-actions">
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary adm-btn-sm"
                            aria-expanded={open}
                            aria-controls={`voucher-detail-${v.id}`}
                            onClick={() => setOpenId(open ? null : v.id)}
                          >
                            {open ? "Ocultar usos" : "Ver usos"}
                          </button>
                          {state.key === "ativo" || state.key === "expirado" ? (
                            <button type="button" className="adm-btn adm-btn-danger adm-btn-sm" onClick={() => onVoid(v)}>
                              Cancelar
                            </button>
                          ) : null}
                          </div>
                        </td>
                      </tr>
                      {open && (
                        <tr className="adm-detail-row" id={`voucher-detail-${v.id}`}>
                          <td colSpan={10} className="is-block">
                            <UsageDetail voucher={v} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={data.page} totalPages={data.totalPages} count={data.count} onChange={setPage} noun="vouchers" nounOne="voucher" />}
      </section>
      )}

      <NewVoucherDialog
        show={showNew}
        onClose={() => setShowNew(false)}
        onCreated={(created) => {
          setShowNew(false);
          toastSuccess(created?.code ? `Voucher ${created.code} criado` : "Voucher criado");
          reload();
        }}
      />
    </div>
  );
}

export default function Vouchers() {
  const { isAdmin, isLoading } = useRole();
  if (isLoading) return null;
  if (!isAdmin) return <AccessRestricted title="Vouchers" />;
  return (
    <div className="adm">
      <Header nomeHeader="Vouchers" />
      <VouchersContent />
    </div>
  );
}
