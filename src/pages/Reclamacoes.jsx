import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../components/Header";
import FormDialog from "../components/admin/FormDialog";
import Pager from "../components/admin/Pager";
import BarList from "../components/charts/BarList";
import { useRole } from "../hooks/useRole";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import { getEmployees } from "../services/employeeService";
import { listReasons } from "../services/reasonService";
import {
  listComplaints,
  createComplaint,
  updateComplaint,
  deleteComplaint,
  getComplaintSummary,
} from "../services/complaintService";
import {
  CATEGORY_NONE,
  KIND_LABELS,
  KIND_OPTIONS,
  NO_CATEGORY_LABEL,
  buildComplaintPayload,
  categoryLabel,
  categoryOptions,
  categoryRows,
  complaintStatus,
  monthStart,
  normalizeComplaintList,
  validateComplaint,
} from "../utils/complaints";
import { shortName, prepareBarList } from "../utils/barList";
import { normalizeReasons, sortReasons } from "../utils/reasons";
import { formatDateBR, formatMonthLabel, todaySaoPaulo } from "../utils/dateTime";
import { countLabel, formatCount } from "../utils/adminFormat";
import { apiErrorMessage } from "../utils/apiError";
import { confirmDestructive, toastSuccess, alertError, escapeHtml } from "../utils/swal";
import "../styles/AdminPages.css";

const PAGE_SIZE = 20;
const isAbort = (err) => err?.name === "CanceledError" || err?.name === "AbortError";

const employeeIdOf = (e) => e?.person_id ?? e?.id;

const formFrom = (complaint, defaultEmployeeId) =>
  complaint
    ? {
        date: complaint.date || todaySaoPaulo(),
        kind: complaint.kind || "",
        employeeId: complaint.employee_id ? String(complaint.employee_id) : "",
        relato: complaint.relato || "",
        solucao: complaint.solucao || "",
        orderId: complaint.service_order_id ? String(complaint.service_order_id) : "",
        categoryId: complaint.category?.id != null ? String(complaint.category.id) : "",
      }
    : {
        date: todaySaoPaulo(),
        kind: "",
        employeeId: defaultEmployeeId ? String(defaultEmployeeId) : "",
        relato: "",
        solucao: "",
        orderId: "",
        categoryId: "",
      };

function ComplaintDialog({ show, editing, employees, defaultEmployee, categories, categoriesState, onClose, onSaved }) {
  const defaultEmployeeId = defaultEmployee?.person_id;
  const today = todaySaoPaulo();
  const [form, setForm] = useState(() => formFrom(editing, defaultEmployeeId));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (show) {
      setForm(formFrom(editing, defaultEmployeeId));
      setErrors({});
    }
  }, [show, editing, defaultEmployeeId]);

  // The chosen person may be off the active list (inactive since, or the
  // logged-in user isn't an "employee" there); the select must still show who
  // will be saved instead of "Selecione" over a hidden id.
  const selectOptions = useMemo(() => {
    const id = form.employeeId;
    if (!id || employees.some((e) => String(employeeIdOf(e)) === id)) return employees;
    const name =
      editing && String(editing.employee_id) === id
        ? editing.employee_name
        : String(defaultEmployee?.person_id) === id
          ? defaultEmployee?.name
          : null;
    return [...employees, { person_id: id, name: `${name || `Funcionário #${id}`} (fora da lista de ativos)` }];
  }, [employees, form.employeeId, editing, defaultEmployee]);

  const categorySelect = useMemo(() => categoryOptions(categories, editing?.category), [categories, editing]);
  // Required for new records only. If the list could not load, the API still
  // enforces it and its pt-BR message shows in the form.
  const requireCategory = !editing && categorySelect.length > 0;

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined, submit: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const found = validateComplaint(form, today, { requireCategory });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const payload = buildComplaintPayload(form, editing?.category?.id ?? null);
      const saved = editing ? await updateComplaint(editing.id, payload) : await createComplaint(payload);
      onSaved(saved, Boolean(editing));
    } catch (err) {
      setErrors({ submit: apiErrorMessage(err, "Não foi possível salvar. Seus dados continuam aqui — tente de novo.") });
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormDialog show={show} title={editing ? "Editar registro" : "Registrar erro ou reclamação"} onClose={onClose} busy={busy}>
      <form className="adm-form" onSubmit={submit} noValidate>
        <div className="adm-form-row">
          <div className="adm-field">
            <label htmlFor="cpl-date">Data *</label>
            <input id="cpl-date" type="date" max={today} className={`adm-input ${errors.date ? "has-error" : ""}`} value={form.date} onChange={set("date")} />
            {errors.date && <span className="adm-error">{errors.date}</span>}
          </div>
          <fieldset className="adm-field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="adm-label">Tipo *</legend>
            <div className="adm-segmented">
              {KIND_OPTIONS.map((o) => (
                <label key={o.value}>
                  <input type="radio" name="cpl-kind" value={o.value} checked={form.kind === o.value} onChange={set("kind")} />
                  <span>{o.label}</span>
                </label>
              ))}
            </div>
            {errors.kind && <span className="adm-error">{errors.kind}</span>}
          </fieldset>
        </div>
        <div className="adm-field">
          <label htmlFor="cpl-category">Categoria{editing ? " (opcional)" : " *"}</label>
          <select
            id="cpl-category"
            className={`adm-select ${errors.categoryId ? "has-error" : ""}`}
            value={form.categoryId}
            onChange={set("categoryId")}
            disabled={categoriesState === "loading" && categorySelect.length === 0}
            aria-invalid={errors.categoryId ? true : undefined}
          >
            <option value="">{categoriesState === "loading" && categorySelect.length === 0 ? "Carregando…" : editing ? NO_CATEGORY_LABEL : "Selecione"}</option>
            {categorySelect.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {errors.categoryId && <span className="adm-error">{errors.categoryId}</span>}
          {categoriesState === "error" && !errors.categoryId && (
            <span className="adm-hint">Não foi possível carregar as categorias. Feche e abra de novo para tentar outra vez.</span>
          )}
        </div>
        <div className="adm-form-row">
          <div className="adm-field">
            <label htmlFor="cpl-employee">Vendedor *</label>
            <select id="cpl-employee" className={`adm-select ${errors.employeeId ? "has-error" : ""}`} value={form.employeeId} onChange={set("employeeId")}>
              <option value="">Selecione</option>
              {selectOptions.map((e) => (
                <option key={employeeIdOf(e)} value={String(employeeIdOf(e))}>
                  {e.name}
                </option>
              ))}
            </select>
            {errors.employeeId && <span className="adm-error">{errors.employeeId}</span>}
          </div>
          <div className="adm-field">
            <label htmlFor="cpl-os">Nº da OS (opcional)</label>
            <input id="cpl-os" inputMode="numeric" className={`adm-input ${errors.orderId ? "has-error" : ""}`} placeholder="Ex.: 1234" value={form.orderId} onChange={set("orderId")} />
            {errors.orderId && <span className="adm-error">{errors.orderId}</span>}
          </div>
        </div>
        <div className="adm-field">
          <label htmlFor="cpl-relato">Relato *</label>
          <textarea id="cpl-relato" rows={4} className={`adm-textarea ${errors.relato ? "has-error" : ""}`} placeholder="O que aconteceu?" value={form.relato} onChange={set("relato")} />
          {errors.relato && <span className="adm-error">{errors.relato}</span>}
        </div>
        <div className="adm-field">
          <label htmlFor="cpl-solucao">Solução</label>
          <textarea id="cpl-solucao" rows={3} className="adm-textarea" placeholder="Deixe em branco se ainda está pendente" value={form.solucao} onChange={set("solucao")} />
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
            {busy ? "Salvando…" : editing ? "Salvar alterações" : "Registrar"}
          </button>
        </div>
      </form>
    </FormDialog>
  );
}

function SummaryCharts({ summary, state, onRetry }) {
  if (state === "error") {
    return (
      <div className="adm-banner is-info" role="status">
        <span>Gráficos indisponíveis no momento.</span>
        <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={onRetry}>
          Tentar novamente
        </button>
      </div>
    );
  }
  const byEmployee = Array.isArray(summary?.by_employee)
    ? summary.by_employee.map((r) => ({ key: r.employee_id ?? r.nome, label: shortName(r.nome) || "Sem vendedor", title: r.nome, value: r.quantidade }))
    : null;
  const byMonth = Array.isArray(summary?.by_month)
    ? [...summary.by_month]
        .sort((a, b) => String(a.mes).localeCompare(String(b.mes)))
        .map((r) => ({ key: r.mes, label: formatMonthLabel(r.mes) || r.mes, value: r.quantidade }))
    : null;

  const byCategory = categoryRows(summary?.by_category);

  const loading = state === "loading" && !summary;
  const empLeader = byEmployee && prepareBarList(byEmployee).find((r) => r.accent);
  const monthLeader = byMonth && prepareBarList(byMonth, { keepOrder: true }).find((r) => r.accent);
  const categoryLeader = byCategory && prepareBarList(byCategory).find((r) => r.accent);

  const card = (id, title, rows, opts) => (
    <section className="adm-card" aria-labelledby={id} aria-busy={state === "loading"}>
      <h3 id={id} className="adm-card-title">
        {title}
      </h3>
      {loading ? (
        <div style={{ display: "grid", gap: 12 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="adm-skeleton" style={{ height: 16 }} />
          ))}
        </div>
      ) : rows === null ? (
        <p className="adm-sub">Indisponível.</p>
      ) : rows.length === 0 ? (
        <p className="adm-sub">Nenhum registro no período.</p>
      ) : (
        <div className={state === "loading" ? "adm-busy" : ""}>
          <BarList rows={rows} keepOrder={opts?.keepOrder} formatValue={formatCount} ariaLabel={title} />
        </div>
      )}
    </section>
  );

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {summary && (summary.total !== undefined || summary.unresolved !== undefined) && (
        <p className="adm-sub">
          {summary.total !== undefined ? countLabel(summary.total, "registro", "registros") : null}
          {summary.unresolved !== undefined ? ` · ${formatCount(summary.unresolved)} pendentes` : null}
          {summary.resolved !== undefined ? ` · ${formatCount(summary.resolved)} resolvidos` : null}
        </p>
      )}
      {/* Full width: category names are long ("Falta de instrução/Atendimento ruim"). */}
      {card("cpl-por-categoria", categoryLeader ? `Por categoria: mais registros em ${categoryLeader.label} (${formatCount(categoryLeader.value)})` : "Por categoria", byCategory)}
      <div className="adm-grid-2">
        {card("cpl-por-vendedor", empLeader ? `${empLeader.label} tem mais registros (${formatCount(empLeader.value)})` : "Registros por vendedor", byEmployee)}
        {card("cpl-por-mes", monthLeader ? `Mais registros em ${monthLeader.label}` : "Registros por mês", byMonth, { keepOrder: true })}
      </div>
    </div>
  );
}

function ReclamacoesContent({ isAdmin, user }) {
  const today = todaySaoPaulo();
  const [start, setStart] = useState(monthStart(today));
  const [end, setEnd] = useState(today);
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [kind, setKind] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoriesState, setCategoriesState] = useState("loading");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState(null);
  const [summaryState, setSummaryState] = useState("loading");
  const [dialog, setDialog] = useState({ show: false, editing: null });
  const [reloadKey, setReloadKey] = useState(0);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const firstFilter = useRef(true);

  const myId = user?.person?.id;
  const myName = user?.person?.name;
  const me = useMemo(() => (myId ? { person_id: myId, name: myName || "Você" } : null), [myId, myName]);

  useEffect(() => {
    let alive = true;
    getEmployees()
      .then((list) => {
        if (!alive) return;
        const rows = Array.isArray(list) ? list.filter((e) => e.active !== false) : [];
        setEmployees(rows);
      })
      .catch(() => {
        // Attendants may not be allowed to list staff; they can still file a
        // record under their own name.
        if (alive) setEmployees([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    listReasons("RECLAMACAO", { includeInactive: false, signal: controller.signal })
      .then((res) => {
        setCategories(sortReasons(normalizeReasons(res)).filter((r) => r.is_active));
        setCategoriesState("done");
      })
      .catch((err) => {
        if (isAbort(err)) return;
        setCategoriesState("error");
      });
    return () => controller.abort();
  }, []);

  const employeeOptions = useMemo(() => {
    if (employees.length) return employees;
    return me ? [me] : [];
  }, [employees, me]);

  useEffect(() => {
    if (firstFilter.current) {
      firstFilter.current = false;
      return;
    }
    setPage(1);
  }, [start, end, employeeFilter, kind, categoryFilter, debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    listComplaints(
      {
        start_date: start,
        end_date: end,
        employee_id: employeeFilter,
        kind,
        category_id: categoryFilter,
        search: debouncedSearch,
        page,
        page_size: PAGE_SIZE,
      },
      { signal: controller.signal }
    )
      .then((res) => {
        setData(normalizeComplaintList(res));
        setError(null);
      })
      .catch((err) => {
        if (isAbort(err)) return;
        setError(apiErrorMessage(err, "Não foi possível carregar os registros."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [start, end, employeeFilter, kind, categoryFilter, debouncedSearch, page, reloadKey]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    const controller = new AbortController();
    setSummaryState("loading");
    getComplaintSummary({ start_date: start, end_date: end }, { signal: controller.signal })
      .then((res) => {
        setSummary(res && typeof res === "object" ? res : null);
        setSummaryState("done");
      })
      .catch((err) => {
        if (isAbort(err)) return;
        setSummaryState("error");
      });
    return () => controller.abort();
  }, [isAdmin, start, end, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const onDelete = async (c) => {
    const ok = await confirmDestructive({
      title: "Excluir este registro?",
      html: `${KIND_LABELS[c.kind] || "Registro"} de <b>${escapeHtml(formatDateBR(c.date))}</b>${c.employee_name ? ` (${escapeHtml(c.employee_name)})` : ""}:<br/><i>${escapeHtml(String(c.relato || "").slice(0, 120))}</i><br/>Ele sai da lista e dos gráficos. Não dá para desfazer.`,
      confirmText: "Excluir registro",
      cancelText: "Manter",
    });
    if (!ok) return;
    try {
      await deleteComplaint(c.id);
      toastSuccess("Registro excluído");
      reload();
    } catch (err) {
      alertError("Não foi possível excluir", apiErrorMessage(err, "Tente de novo em instantes."));
    }
  };

  const hasFilters = employeeFilter || kind || categoryFilter || debouncedSearch;
  const rows = data?.rows || [];

  return (
    <div className="adm-page">
      <section className="adm-card" aria-label="Filtros">
        <div className="adm-toolbar">
          <div className="adm-field adm-search">
            <label htmlFor="cpl-search">Buscar</label>
            <input id="cpl-search" type="search" className="adm-input" placeholder="Buscar no relato, solução ou cliente" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="adm-field">
            <label htmlFor="cpl-start">De</label>
            <input id="cpl-start" type="date" className="adm-input" value={start} max={end} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div className="adm-field">
            <label htmlFor="cpl-end">Até</label>
            <input id="cpl-end" type="date" className="adm-input" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
          </div>
          <div className="adm-field">
            <label htmlFor="cpl-filter-employee">Vendedor</label>
            <select id="cpl-filter-employee" className="adm-select" value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}>
              <option value="">Todos</option>
              {employeeOptions.map((e) => (
                <option key={employeeIdOf(e)} value={String(employeeIdOf(e))}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>
          <div className="adm-field">
            <label htmlFor="cpl-filter-kind">Tipo</label>
            <select id="cpl-filter-kind" className="adm-select" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">Todos</option>
              {KIND_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="adm-field">
            <label htmlFor="cpl-filter-category">Categoria</label>
            <select id="cpl-filter-category" className="adm-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">Todas</option>
              <option value={CATEGORY_NONE}>{NO_CATEGORY_LABEL}</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <span className="adm-spacer" />
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setDialog({ show: true, editing: null })}>
            <i className="bi bi-plus-lg" aria-hidden="true" /> Registrar
          </button>
        </div>
      </section>

      {isAdmin && <SummaryCharts summary={summary} state={summaryState} onRetry={reload} />}

      {error && (
        <div className="adm-banner" role="alert">
          <span>{data ? `${error} Mostrando a última lista carregada.` : error}</span>
          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      )}

      {(data || loading) && (
      <section className="adm-card" aria-label="Registros" aria-busy={loading}>
        {!data && loading ? (
          <div style={{ display: "grid", gap: 12 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="adm-skeleton" />
            ))}
          </div>
        ) : !data ? null : rows.length === 0 ? (
          <div className="adm-empty">
            <i className="bi bi-clipboard-check" aria-hidden="true" />
            <p className="adm-empty-title">Nenhum registro no período</p>
            {hasFilters ? (
              <button
                type="button"
                className="adm-btn adm-btn-secondary"
                onClick={() => {
                  setEmployeeFilter("");
                  setKind("");
                  setCategoryFilter("");
                  setSearch("");
                }}
              >
                Limpar filtros
              </button>
            ) : (
              <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setDialog({ show: true, editing: null })}>
                Registrar erro ou reclamação
              </button>
            )}
          </div>
        ) : (
          <div className={`adm-table-wrap ${loading ? "adm-busy" : ""}`}>
            <table className="adm-table is-stackable">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Tipo</th>
                  <th>Categoria</th>
                  <th>Vendedor</th>
                  <th>Relato</th>
                  <th>Solução</th>
                  <th>Situação</th>
                  {isAdmin && (
                    <th className="adm-actions">
                      <span className="visually-hidden">Ações</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const st = complaintStatus(c);
                  return (
                    <tr key={c.id}>
                      <td data-label="Data">{formatDateBR(c.date)}</td>
                      <td data-label="Tipo" className="is-primary">
                        {KIND_LABELS[c.kind] || c.kind || "—"}
                        {c.service_order_id ? (
                          <>
                            {" · "}
                            <Link className="adm-link adm-nowrap" to={`/ordens/${c.service_order_id}`}>
                              OS #{c.service_order_id}
                            </Link>
                          </>
                        ) : null}
                      </td>
                      <td data-label="Categoria">
                        {c.category?.name ? c.category.name : <span className="adm-dash">{categoryLabel(c)}</span>}
                      </td>
                      <td data-label="Vendedor" title={c.employee_name || undefined}>
                        {c.employee_name ? shortName(c.employee_name) : <span className="adm-dash">—</span>}
                      </td>
                      <td data-label="Relato" className="is-block">
                        <span className="adm-clamp" title={c.relato}>
                          {c.relato || "—"}
                        </span>
                        {c.client_name ? <span className="adm-hint">Cliente: {c.client_name}</span> : null}
                      </td>
                      <td data-label="Solução" className="is-block">
                        {c.solucao ? (
                          <span className="adm-clamp" title={c.solucao}>
                            {c.solucao}
                          </span>
                        ) : (
                          <span className="adm-dash">—</span>
                        )}
                      </td>
                      <td data-label="Situação">
                        <span className={`adm-status is-${st.tone}`}>{st.label}</span>
                      </td>
                      {isAdmin && (
                        <td className="adm-actions">
                          <div className="adm-row-actions">
                          <button type="button" className="adm-btn adm-btn-secondary adm-btn-sm" onClick={() => setDialog({ show: true, editing: c })}>
                            Editar
                          </button>
                          <button type="button" className="adm-btn adm-btn-danger adm-btn-sm" onClick={() => onDelete(c)}>
                            Excluir
                          </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager page={data.page} totalPages={data.totalPages} count={data.count} onChange={setPage} noun="registros" />}
      </section>
      )}

      <ComplaintDialog
        show={dialog.show}
        editing={dialog.editing}
        employees={employeeOptions}
        defaultEmployee={me}
        categories={categories}
        categoriesState={categoriesState}
        onClose={() => setDialog({ show: false, editing: null })}
        onSaved={(_, wasEdit) => {
          setDialog({ show: false, editing: null });
          toastSuccess(wasEdit ? "Registro atualizado" : "Registro salvo");
          reload();
        }}
      />
    </div>
  );
}

export default function Reclamacoes() {
  const { isAdmin, isLoading, user } = useRole();
  if (isLoading) return null;
  return (
    <div className="adm">
      <Header nomeHeader="Erros e reclamações" />
      <ReclamacoesContent isAdmin={isAdmin} user={user} />
    </div>
  );
}
