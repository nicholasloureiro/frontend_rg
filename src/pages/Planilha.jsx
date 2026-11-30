import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { serviceOrderService } from "../services/serviceOrderService";
import { MaterialReactTable } from "material-react-table";
import { Pagination, useMediaQuery } from "@mui/material";
import Header from "../components/Header";
import InputDate from "../components/InputDate";
import { useAuth } from "../hooks/useAuth";
import { formatDateBR, toLocalIsoDate } from "../utils/dateTime";
import { toNumber } from "../utils/money";
import { capitalizeText } from "../utils/capitalizeText";
import {
  classifyPlanilhaRow,
  PLANILHA_ROW_KINDS,
  planilhaFormaLabel,
  planilhaRecordsCaption,
} from "../utils/planilhaRows";
import "../styles/Planilha.css";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

// Empty cells stay empty: "R$ 0,00" in a row without a value read as a real zero.
const money = (value) => (value === null || value === undefined || value === "" ? "—" : BRL.format(toNumber(value)));

// "MARIA FERNANDA DE SOUZA" broke into four lines in the column; "Maria S." does not.
const shortName = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "—";
  const first = capitalizeText(parts[0].toLowerCase());
  if (parts.length === 1) return first;
  return `${first} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
};

const FECHAMENTO_TEXT = {
  fechada: "Sim",
  nao_fechada: "Não",
  pendente: "Pendente",
  pagamento_avulso: "—",
  cancelada: "Cancelada",
};

const OsCell = ({ row }) => {
  const kind = classifyPlanilhaRow(row);
  if (kind === "pagamento_avulso") {
    return <span className="planilha-avulso-text">Pagamento avulso</span>;
  }
  const prova = row.tem_prova || row.data_prova;
  return (
    <span className="planilha-os-cell">
      <span>#{row.numero_os}</span>
      {kind === "cancelada" && <span className="planilha-chip planilha-chip--cancelada">CANCELADA</span>}
      {prova && (
        <span className="planilha-chip planilha-chip--prova">
          Prova{row.data_prova ? ` ${formatDateBR(row.data_prova).slice(0, 5)}` : ""}
        </span>
      )}
    </span>
  );
};

const Legend = () => (
  <ul className="planilha-legend" aria-label="Legenda das cores das linhas">
    {Object.entries(PLANILHA_ROW_KINDS).map(([key, info]) => (
      <li key={key}>
        <span className={`planilha-swatch ${info.className}`} aria-hidden="true"></span>
        {info.label}
      </li>
    ))}
  </ul>
);

const Planilha = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdministrator = user?.person?.person_type?.type === "ADMINISTRADOR";
  const isNarrow = useMediaQuery("(max-width:768px)");

  const [data, setData] = useState([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize] = useState(50);
  const [totals, setTotals] = useState({});
  const [availableFilters, setAvailableFilters] = useState({ canais: [], atendentes: [] });

  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(null);
  const [search, setSearch] = useState("");
  const [searchDebounced, setSearchDebounced] = useState("");
  const [fechamentoFilter, setFechamentoFilter] = useState("");
  const [canalFilter, setCanalFilter] = useState("");
  const [atendenteFilter, setAtendenteFilter] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearchDebounced(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const filters = { page: currentPage, page_size: pageSize };
      if (startDate) filters.start_date = toLocalIsoDate(startDate);
      if (endDate) filters.end_date = toLocalIsoDate(endDate);
      if (searchDebounced) filters.search = searchDebounced;
      if (fechamentoFilter) filters.fechamento = fechamentoFilter;
      if (canalFilter) filters.canal = canalFilter;
      if (atendenteFilter) filters.atendente = atendenteFilter;

      const res = await serviceOrderService.getPlanilha(filters);
      setData(res.results || []);
      setTotalPages(res.total_pages || 1);
      setTotalCount(res.count || 0);
      setTotals(res.totals || {});
      if (res.available_filters) setAvailableFilters(res.available_filters);
      setHasLoaded(true);
    } catch (err) {
      console.error("Erro ao carregar planilha:", err);
      // Keep the previous rows and totals: wiping them showed zeros as if real.
      setLoadError("Não foi possível carregar a planilha.");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, startDate, endDate, searchDebounced, fechamentoFilter, canalFilter, atendenteFilter]);

  // Filtro novo volta à página 1 com uma única busca
  const filtersKey = JSON.stringify([startDate, endDate, searchDebounced, fechamentoFilter, canalFilter, atendenteFilter]);
  const lastFiltersKey = useRef(filtersKey);

  useEffect(() => {
    if (!isAdministrator) return;
    if (lastFiltersKey.current !== filtersKey) {
      lastFiltersKey.current = filtersKey;
      if (currentPage !== 1) {
        setCurrentPage(1);
        return;
      }
    }
    fetchData();
    // filtersKey is derived from the same values fetchData depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchData, isAdministrator]);

  const openRow = useCallback((row) => {
    if (classifyPlanilhaRow(row) === "pagamento_avulso" || !row.numero_os) return;
    navigate(`/ordens/${row.numero_os}`);
  }, [navigate]);

  const columns = useMemo(
    () => [
      { accessorKey: "data", header: "Data", size: 90, Cell: ({ cell }) => formatDateBR(cell.getValue()) },
      { accessorKey: "numero_os", header: "OS", size: 120, Cell: ({ row }) => <OsCell row={row.original} /> },
      { accessorKey: "nome_cliente", header: "Nome do cliente", size: 170, Cell: ({ cell }) => capitalizeText(String(cell.getValue() || "").toLowerCase()) || "—" },
      { accessorKey: "cliente", header: "Tipo de cliente", size: 100, Cell: ({ cell }) => capitalizeText(String(cell.getValue() || "").toLowerCase()) || "—" },
      { accessorKey: "atendente", header: "Atendente", size: 90, Cell: ({ cell }) => shortName(cell.getValue()) },
      { accessorKey: "canal", header: "Canal", size: 90, Cell: ({ cell }) => capitalizeText(String(cell.getValue() || "").toLowerCase()) || "—" },
      {
        id: "fechamento", header: "Fechou", size: 90,
        accessorFn: (row) => FECHAMENTO_TEXT[classifyPlanilhaRow(row)],
      },
      { accessorKey: "valor", header: "Valor", size: 100, Cell: ({ cell }) => <span className="planilha-num">{money(cell.getValue())}</span> },
      { id: "forma", header: "Forma", size: 100, accessorFn: (row) => planilhaFormaLabel(row) },
      { accessorKey: "valor_total_venda", header: "Total da venda", size: 110, Cell: ({ cell }) => <span className="planilha-num">{money(cell.getValue())}</span> },
      { accessorKey: "justificativa", header: "Justificativa", size: 200, Cell: ({ cell }) => <span className="planilha-justificativa">{cell.getValue() || ""}</span> },
    ],
    []
  );

  if (!isAdministrator) {
    return (
      <div className="planilha-page">
        <Header nomeHeader="Planilha" />
        <div className="planilha-container" style={{ textAlign: "center", padding: 60 }}>
          <i className="bi bi-lock" style={{ fontSize: 48, color: "#999" }} aria-hidden="true"></i>
          <h3 style={{ marginTop: 16, color: "#666" }}>Acesso restrito</h3>
          <p style={{ color: "#666" }}>Apenas administradores podem acessar a planilha.</p>
        </div>
      </div>
    );
  }

  const avulsos = Number(totals.total_lancamentos_avulsos) || 0;
  const show = (value, render = (v) => v) => (hasLoaded && value !== undefined && value !== null ? render(value) : "—");

  return (
    <div className="planilha-page">
      <Header nomeHeader="Planilha" />
      <div className="planilha-container">
        {loadError && (
          <div className="planilha-error" role="alert">
            <span>
              {loadError}
              {hasLoaded ? " Os dados abaixo são da última consulta que deu certo." : ""}
            </span>
            <button type="button" className="planilha-retry" onClick={fetchData} disabled={loading}>
              {loading ? "Tentando…" : "Tentar novamente"}
            </button>
          </div>
        )}

        <div className="planilha-totals">
          <div className="total-card">
            <span className="total-label">Total de OS</span>
            <span className="total-value">{show(totals.total_os)}</span>
            {hasLoaded && avulsos > 0 && (
              <span className="total-sub">+ {avulsos} {avulsos === 1 ? "lançamento avulso" : "lançamentos avulsos"}</span>
            )}
          </div>
          <div className="total-card">
            <span className="total-label">Fechadas</span>
            <span className="total-value" style={{ color: "#2e7d32" }}>{show(totals.total_fechadas)}</span>
          </div>
          <div className="total-card">
            <span className="total-label">Conversão</span>
            <span className="total-value" style={{ color: "#1565c0" }}>{show(totals.taxa_conversao, (v) => `${v}%`)}</span>
          </div>
          <div className="total-card">
            <span className="total-label">Total recebido</span>
            <span className="total-value" style={{ color: "#2e7d32" }}>{show(totals.total_recebido, (v) => BRL.format(toNumber(v)))}</span>
          </div>
          <div className="total-card">
            <span className="total-label">Total vendido</span>
            <span className="total-value" style={{ color: "#1565c0" }}>{show(totals.total_vendido, (v) => BRL.format(toNumber(v)))}</span>
          </div>
        </div>

        <div className="planilha-filters">
          <div className="filter-group">
            <label>De</label>
            <InputDate selectedDate={startDate} onDateChange={setStartDate} placeholderText="Data inicial" />
          </div>
          <div className="filter-group">
            <label>Até</label>
            <InputDate selectedDate={endDate} onDateChange={setEndDate} placeholderText="Data final" />
          </div>
          <div className="filter-group">
            <label htmlFor="planilha-fechamento">Fechou</label>
            <select id="planilha-fechamento" value={fechamentoFilter} onChange={(e) => setFechamentoFilter(e.target.value)} className="planilha-select">
              <option value="">Todos</option>
              <option value="SIM">Sim</option>
              <option value="NAO">Não</option>
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="planilha-canal">Canal</label>
            <select id="planilha-canal" value={canalFilter} onChange={(e) => setCanalFilter(e.target.value)} className="planilha-select">
              <option value="">Todos</option>
              {availableFilters.canais.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="planilha-atendente">Atendente</label>
            <select id="planilha-atendente" value={atendenteFilter} onChange={(e) => setAtendenteFilter(e.target.value)} className="planilha-select">
              <option value="">Todos</option>
              {availableFilters.atendentes.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div className="filter-group planilha-search">
            <label htmlFor="planilha-busca">Buscar</label>
            <input
              id="planilha-busca"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nome, CPF, OS..."
              className="planilha-select"
            />
          </div>
          <div className="filter-group" style={{ alignSelf: "flex-end" }}>
            <span className="result-count">{hasLoaded ? planilhaRecordsCaption(totalCount, totals) : ""}</span>
          </div>
        </div>

        <Legend />

        {isNarrow ? (
          <ul className={`planilha-cards ${loading ? "is-refreshing" : ""}`} aria-busy={loading}>
            {hasLoaded && data.length === 0 && <li className="planilha-empty">Nenhuma linha no período.</li>}
            {data.map((row, index) => {
              const kind = classifyPlanilhaRow(row);
              const clickable = kind !== "pagamento_avulso" && row.numero_os;
              const content = (
                <>
                  <div className="planilha-card-top">
                    <strong>{capitalizeText(String(row.nome_cliente || "").toLowerCase()) || "Cliente sem nome"}</strong>
                    <OsCell row={row} />
                  </div>
                  <div className="planilha-card-line">
                    {formatDateBR(row.data)} · {money(row.valor)} · {planilhaFormaLabel(row)}
                  </div>
                  <div className="planilha-card-line">
                    Fechou: {FECHAMENTO_TEXT[kind]}
                    {row.cliente ? ` · ${capitalizeText(String(row.cliente).toLowerCase())}` : ""}
                    {row.atendente ? ` · ${shortName(row.atendente)}` : ""}
                    {row.valor_total_venda !== "" && row.valor_total_venda != null ? ` · Total ${money(row.valor_total_venda)}` : ""}
                  </div>
                  {row.justificativa && <div className="planilha-card-note">{row.justificativa}</div>}
                </>
              );
              return (
                <li key={`${row.numero_os || "avulso"}-${row.tipo || ""}-${index}`} className={`planilha-card ${PLANILHA_ROW_KINDS[kind].className}`}>
                  {clickable ? (
                    <button type="button" className="planilha-card-button" onClick={() => openRow(row)} aria-label={`Abrir OS #${row.numero_os}`}>
                      {content}
                    </button>
                  ) : (
                    <div className="planilha-card-button">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="planilha-table-wrapper">
            <MaterialReactTable
              columns={columns}
              data={data}
              enableColumnActions={false}
              enableColumnFilters={false}
              enableTopToolbar={false}
              enableBottomToolbar={false}
              enablePagination={false}
              enableSorting={false}
              enableGlobalFilter={false}
              enableStickyHeader={true}
              state={{ isLoading: loading && !hasLoaded, showProgressBars: loading && hasLoaded }}
              localization={{ noRecordsToDisplay: "Nenhuma linha no período." }}
              muiTableContainerProps={{
                sx: { maxHeight: "calc(100vh - 420px)", minHeight: 240 },
              }}
              muiTableBodyRowProps={({ row }) => {
                const kind = classifyPlanilhaRow(row.original);
                const clickable = kind !== "pagamento_avulso" && row.original.numero_os;
                return {
                  className: PLANILHA_ROW_KINDS[kind].className,
                  onClick: clickable ? () => openRow(row.original) : undefined,
                  onKeyDown: clickable ? (e) => { if (e.key === "Enter") openRow(row.original); } : undefined,
                  tabIndex: clickable ? 0 : undefined,
                  title: clickable ? `Abrir OS #${row.original.numero_os}` : undefined,
                  sx: { cursor: clickable ? "pointer" : "default" },
                };
              }}
              muiTableHeadCellProps={{
                sx: {
                  backgroundColor: "#1F3B4D",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: "12px",
                  padding: "8px 8px",
                  borderRight: "1px solid #2a5068",
                },
              }}
              muiTableBodyCellProps={{
                sx: {
                  padding: "6px 8px",
                  fontSize: "13px",
                  borderRight: "1px solid #e0e0e0",
                },
              }}
            />
          </div>
        )}

        {totalPages > 1 && (
          <div className="planilha-pagination">
            <Pagination
              count={totalPages}
              page={currentPage}
              onChange={(_, p) => setCurrentPage(p)}
              color="primary"
              showFirstButton
              showLastButton
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default Planilha;
