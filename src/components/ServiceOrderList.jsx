import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MaterialReactTable } from "material-react-table";
import { Pagination } from "@mui/material";
import Swal from "sweetalert2";
import { serviceOrderService } from "../services/serviceOrderService";
import "../styles/ServiceOrderList.css";
import { capitalizeText } from "../utils/capitalizeText";
import { mascaraTelefoneInternacional } from "../utils/Mascaras";
import { orderHasPayment } from "../utils/orderHasPayment";
import { formatDateBR, parseLocalDate } from "../utils/dateTime";
import { formatCurrency } from "../utils/format";
import { toNumber } from "../utils/money";
import { TABS, tabByKey } from "../utils/orderPhase";
import {
  ORDERING_OPTIONS,
  PAGE_SIZES,
  parseOrderListParams,
  scrollKey,
  toApiFilters,
  withFilters,
  withTab,
} from "../utils/orderListParams";
import { confirmDialog, showError, showToast } from "../utils/swal";
import Button from "./Button";
import InputDate from "./InputDate";
import CustomSelect from "./CustomSelect";
import OrderCard from "./orders/OrderCard";
import OrderRowActions from "./orders/OrderRowActions";
import RefusalModal from "./orders/RefusalModal";
import PickupModal from "./orders/PickupModal";
import AddPaymentModal from "./orders/AddPaymentModal";
import RefundModal from "./orders/RefundModal";
import AssignAttendantModal from "./orders/AssignAttendantModal";
import ChangePhaseModal from "./orders/ChangePhaseModal";
import { useAuth } from "../hooks/useAuth";
import { useOrderPrinter } from "../hooks/useOrderPrinter";
import { useOrderListParams } from "../hooks/useOrderListParams";

// What the per-phase date filter filters on (backend filter_date map).
const DATE_FILTER_LABELS = {
  PENDENTE: "Data do pedido",
  EM_PRODUCAO: "Data de produção",
  AGUARDANDO_RETIRADA: "Data de retirada",
  AGUARDANDO_DEVOLUCAO: "Data de devolução",
  ATRASADO: "Data de retirada",
  FINALIZADO: "Data de finalização",
  RECUSADA: "Data de recusa",
};

const VIEW_KEY = "ordens-visualizacao";
const VIEW_OPTIONS = [
  { value: "table", label: "Lista" },
  { value: "cards", label: "Cards" },
];
const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((n) => ({ value: String(n), label: `${n} por página` }));

const readView = () => {
  try {
    return localStorage.getItem(VIEW_KEY) === "cards" ? "cards" : "table";
  } catch {
    return "table";
  }
};

const toIsoDay = (date) => {
  if (!date) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const money = (value) => formatCurrency(toNumber(value));

const Truncated = ({ text }) => (
  <span className="cell-truncate" title={text}>
    {text}
  </span>
);

const ServiceOrderList = ({ error }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isAdministrator = user?.person?.person_type?.type === "ADMINISTRADOR";
  const { printOrder, printHost } = useOrderPrinter();
  const { params, key: paramsKey, setParams } = useOrderListParams();
  const activeTab = params.aba;

  const [orders, setOrders] = useState([]);
  // The phase the rows on screen belong to: a refetch of the same tab keeps
  // them visible, a tab switch must not show another phase's actions.
  const [rowsPhase, setRowsPhase] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [internalError, setInternalError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const ordersRequest = useRef(null);
  const [refusalReasons, setRefusalReasons] = useState([]);
  const [tabCounts, setTabCounts] = useState({});
  const [dialog, setDialog] = useState(null);
  const [printingId, setPrintingId] = useState(null);
  const [viewMode, setViewMode] = useState(readView);
  const [showSearchPanel, setShowSearchPanel] = useState(Boolean(params.busca || params.de || params.ate));
  const [searchDraft, setSearchDraft] = useState(params.busca);
  const [periodDraft, setPeriodDraft] = useState({ de: params.de, ate: params.ate });

  const tabsContainerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkTabsScroll = () => {
    const container = tabsContainerRef.current;
    if (container) {
      setCanScrollLeft(container.scrollLeft > 0);
      setCanScrollRight(container.scrollLeft < container.scrollWidth - container.clientWidth - 1);
    }
  };

  const scrollTabs = (direction) => {
    tabsContainerRef.current?.scrollBy({ left: direction === "left" ? -200 : 200, behavior: "smooth" });
  };

  useEffect(() => {
    checkTabsScroll();
    window.addEventListener("resize", checkTabsScroll);
    return () => window.removeEventListener("resize", checkTabsScroll);
  }, []);

  // Back/forward changes the URL under us; the drafts follow it.
  useEffect(() => {
    setSearchDraft(params.busca);
    setPeriodDraft({ de: params.de, ate: params.ate });
  }, [params.busca, params.de, params.ate]);

  const setParamsRef = useRef(setParams);
  setParamsRef.current = setParams;

  // One fetch per distinct list state; the previous request is aborted so a
  // slow answer for another tab never overwrites the current one.
  useEffect(() => {
    const p = parseOrderListParams(paramsKey);
    ordersRequest.current?.abort();
    const request = new AbortController();
    ordersRequest.current = request;
    setLoading(true);
    setInternalError(null);

    serviceOrderService
      .searchServiceOrders(p.aba, toApiFilters(p), { signal: request.signal })
      .then((data) => {
        const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
        setOrders(rows);
        setRowsPhase(p.aba);
        setTotalPages(data?.total_pages || 1);
      })
      .catch((err) => {
        if (err.code === "ERR_CANCELED") return;
        // The last row of the last page left the list: step back one page.
        if (err.response?.status === 404 && p.pagina > 1) {
          setParamsRef.current({ ...p, pagina: p.pagina - 1 });
          return;
        }
        console.error("Erro:", err);
        setInternalError("Erro ao carregar ordens de serviço");
      })
      .finally(() => {
        if (ordersRequest.current === request) setLoading(false);
      });

    return () => request.abort();
  }, [paramsKey, reloadTick]);

  const fetchTabCounts = useCallback(async () => {
    try {
      setTabCounts(await serviceOrderService.getPhaseCounts());
    } catch (err) {
      console.error("Erro ao carregar contagem de ordens:", err);
    }
  }, []);

  useEffect(() => {
    fetchTabCounts();
    serviceOrderService
      .getRefusalReasons()
      .then((data) => setRefusalReasons(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Erro ao carregar motivos de recusa:", err));
  }, [fetchTabCounts]);

  // Back from an OS: put the attendant where they were in the list.
  const scrollRestored = useRef(false);
  useEffect(() => {
    if (scrollRestored.current || loading || rowsPhase !== activeTab) return;
    scrollRestored.current = true;
    try {
      const key = scrollKey(location.search);
      const saved = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      if (saved !== null) requestAnimationFrame(() => window.scrollTo(0, Number(saved) || 0));
    } catch {
      // Storage blocked (private mode): the list simply opens at the top.
    }
  }, [loading, rowsPhase, activeTab, location.search]);

  const reloadOrders = useCallback(() => {
    setReloadTick((t) => t + 1);
    fetchTabCounts();
  }, [fetchTabCounts]);

  const changeView = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_KEY, mode);
    } catch {
      // Not persisted; the choice still holds for this visit.
    }
  };

  const goToTab = (tabKey) => setParams(withTab(params, tabKey), { replace: false });
  const goToPage = (page) => setParams({ ...params, pagina: page }, { replace: false });
  const applyFilters = (patch) => setParams(withFilters(params, patch));

  const handleSearch = () =>
    applyFilters({ busca: searchDraft.trim(), de: periodDraft.de, ate: periodDraft.ate });

  const handleClearSearch = () => {
    setSearchDraft("");
    setPeriodDraft({ de: null, ate: null });
    applyFilters({ busca: "", de: null, ate: null });
  };

  const openOrder = useCallback(
    (order) => {
      try {
        sessionStorage.setItem(scrollKey(location.search), String(window.scrollY));
      } catch {
        // Without storage the list reopens at the top; nothing else breaks.
      }
      navigate(`/ordens/${order.id}`, { state: { from: location.search } });
    },
    [navigate, location.search]
  );

  const handleEditOrder = (order) => {
    if (!order.employee_name || order.employee_name.trim() === "") {
      Swal.fire({
        title: "Atendente não definido",
        text: "Por favor, defina um atendente antes de editar esta ordem de serviço.",
        icon: "warning",
        confirmButtonColor: "#1F3B4D",
        confirmButtonText: "Entendi",
      });
      return;
    }
    openOrder(order);
  };

  const confirmAndRun = async ({ confirm, run, success, failure }) => {
    if (!(await confirmDialog(confirm))) return;
    try {
      await run();
      showToast(success);
      reloadOrders();
    } catch (err) {
      console.error(err);
      showError(failure(err));
    }
  };

  const handleMarkAsReturned = (order) =>
    confirmAndRun({
      confirm: {
        title: "Confirmar devolução",
        text: `Marcar a OS #${order.id} como devolvida? Ela vai para Finalizadas.`,
        confirmText: "Marcar como devolvida",
      },
      run: () => serviceOrderService.finishServiceOrder(order.id),
      success: `OS #${order.id} marcada como devolvida`,
      failure: () => "Não foi possível marcar a OS como devolvida. Tente novamente.",
    });

  const handleMarkAsReady = (order) =>
    confirmAndRun({
      confirm: {
        title: "Confirmar produção",
        text: `Marcar a OS #${order.id} como produzida? Ela vai para Aguardando retirada.`,
        confirmText: "Marcar como produzida",
      },
      run: () => serviceOrderService.markAsReady(order.id),
      success: `OS #${order.id} marcada como produzida`,
      failure: () => "Não foi possível marcar a OS como produzida. Tente novamente.",
    });

  const handleReturnToPending = (order) =>
    confirmAndRun({
      confirm: {
        title: "Voltar para pendentes",
        text: `Devolver a OS #${order.id} para Pendentes?`,
        confirmText: "Voltar para pendentes",
      },
      run: () => serviceOrderService.returnToPending(order.id),
      success: `OS #${order.id} voltou para Pendentes`,
      failure: (err) => err.response?.data?.message || "Não foi possível voltar a OS para pendentes.",
    });

  const handleDeleteOrder = (order) =>
    confirmAndRun({
      confirm: {
        title: `Excluir a OS #${order.id}?`,
        text: `A OS será apagada de vez e não dá para desfazer.${
          orderHasPayment(order)
            ? ` Ela tem ${money(order.advance_payment)} pagos, e esse valor sai do Financeiro.`
            : ""
        }`,
        confirmText: "Excluir OS",
        destructive: true,
      },
      run: () => serviceOrderService.deleteServiceOrder(order.id),
      success: `OS #${order.id} excluída`,
      failure: (err) =>
        err.response?.status === 403
          ? "Você não tem permissão para excluir esta OS."
          : err.response?.status === 400
          ? err.response?.data?.message || "Esta OS não pode ser excluída."
          : "Não foi possível excluir a OS. Tente novamente.",
    });

  const handlePrint = async (order) => {
    setPrintingId(order.id);
    try {
      await printOrder(order.id);
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      showError(`Não foi possível gerar o PDF da OS #${order.id}. Tente novamente.`);
    } finally {
      setPrintingId(null);
    }
  };

  const handleAction = (actionId, order) => {
    switch (actionId) {
      case "editar":
        return handleEditOrder(order);
      case "produzida":
        return handleMarkAsReady(order);
      case "devolvida":
        return handleMarkAsReturned(order);
      case "reabrir":
        return handleReturnToPending(order);
      case "excluir":
        return handleDeleteOrder(order);
      case "imprimir":
        return handlePrint(order);
      default:
        return setDialog({ type: actionId, order });
    }
  };
  // Cards are memoised; stable callbacks keep them from re-rendering.
  const actionRef = useRef(handleAction);
  actionRef.current = handleAction;
  const onAction = useCallback((...args) => actionRef.current(...args), []);
  const openRef = useRef(handleEditOrder);
  openRef.current = handleEditOrder;
  const onOpen = useCallback((order) => openRef.current(order), []);

  const closeDialog = () => setDialog(null);

  const columns = useMemo(
    () => [
      { accessorKey: "id", header: "OS", size: 70, Cell: ({ cell }) => `#${cell.getValue()}` },
      { accessorFn: (row) => formatDateBR(row.order_date), id: "atendimento", header: "Atendimento", size: 110 },
      {
        accessorFn: (row) => capitalizeText(row.client?.name || "—"),
        id: "client",
        header: "Cliente",
        size: 180,
        Cell: ({ cell }) => <Truncated text={cell.getValue()} />,
      },
      {
        accessorFn: (row) => money(row.remaining_payment),
        id: "restante",
        header: "Restante",
        size: 110,
        muiTableBodyCellProps: { align: "right" },
        muiTableHeadCellProps: { align: "right" },
      },
      {
        accessorFn: (row) =>
          row.client?.contacts?.[0]?.phone ? mascaraTelefoneInternacional(row.client.contacts[0].phone) : "—",
        id: "phone",
        header: "Telefone",
        size: 150,
      },
      {
        accessorFn: (row) => (row.event_name ? capitalizeText(row.event_name) : "—"),
        id: "event",
        header: "Evento",
        size: 180,
        Cell: ({ cell }) => <Truncated text={cell.getValue()} />,
      },
      {
        accessorFn: (row) => formatDateBR(row.retirada_date),
        id: "retirada",
        header: "Retirada",
        size: 100,
        Cell: ({ cell, row }) => (
          <span className={row.original.esta_atrasada ? "cell-late" : ""}>{cell.getValue()}</span>
        ),
      },
      { accessorFn: (row) => formatDateBR(row.devolucao_date), id: "devolucao", header: "Devolução", size: 100 },
      {
        accessorFn: (row) => (row.employee_name ? capitalizeText(row.employee_name) : "—"),
        id: "atendente",
        header: "Atendente",
        size: 140,
        Cell: ({ cell }) => <Truncated text={cell.getValue()} />,
      },
      {
        accessorFn: (row) => money(row.total_value),
        id: "total",
        header: "Total",
        size: 110,
        muiTableBodyCellProps: { align: "right" },
        muiTableHeadCellProps: { align: "right" },
      },
      {
        id: "actions",
        header: "Ações",
        size: 170,
        Cell: ({ row }) => (
          <OrderRowActions
            order={row.original}
            phase={rowsPhase || activeTab}
            isAdmin={isAdministrator}
            layout="table"
            busyAction={printingId === row.original.id ? "imprimir" : undefined}
            onAction={onAction}
          />
        ),
      },
    ],
    [rowsPhase, activeTab, isAdministrator, printingId, onAction]
  );

  const showRows = rowsPhase === activeTab && orders.length > 0;
  const hasFilters = Boolean(params.busca || params.data || params.de || params.ate);
  const activeTabInfo = tabByKey(activeTab);
  const rowsTab = rowsPhase || activeTab;

  let content;
  if (loading && !showRows) {
    content = (
      <div className="loading-container">
        <div className="loading-spinner" style={{ color: "var(--color-accent)" }}></div>
        <p>Carregando ordens de serviço...</p>
      </div>
    );
  } else if ((error || internalError) && !showRows) {
    content = (
      <div className="error-state-service-order">
        <i className="bi bi-exclamation-triangle" aria-hidden="true"></i>
        <h3>Erro ao carregar ordens de serviço</h3>
        <p>{error || internalError}</p>
        <Button
          variant="primary"
          text="Tentar novamente"
          iconName="arrow-clockwise"
          iconPosition="left"
          onClick={reloadOrders}
          disabled={loading}
          style={{ width: "fit-content" }}
        />
      </div>
    );
  } else if (!showRows) {
    content = (
      <div className="empty-state">
        <h3>
          {params.busca
            ? `Nenhuma OS em ${capitalizeText(activeTabInfo?.label || "")} para "${params.busca}".`
            : activeTabInfo?.empty}
        </h3>
        {hasFilters && (
          <Button
            variant="light"
            text="Limpar filtros"
            iconName="x-circle"
            iconPosition="left"
            onClick={() => applyFilters({ busca: "", data: null, de: null, ate: null })}
            style={{ width: "fit-content", marginTop: 12 }}
          />
        )}
      </div>
    );
  } else if (viewMode === "cards") {
    content = (
      <div className="orders-grid">
        {orders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            phase={rowsTab}
            isAdmin={isAdministrator}
            late={!!order.esta_atrasada}
            busyAction={printingId === order.id ? "imprimir" : undefined}
            onOpen={onOpen}
            onAction={onAction}
          />
        ))}
      </div>
    );
  } else {
    content = (
      <div className="orders-table-wrapper">
        <MaterialReactTable
          columns={columns}
          data={orders}
          getRowId={(row) => String(row.id)}
          enableSorting={false}
          enablePagination={false}
          enableBottomToolbar={false}
          enableTopToolbar={false}
          enableGlobalFilter={false}
          enableColumnFilters={false}
          enableColumnActions={false}
          enableColumnPinning
          enableDensityToggle={false}
          initialState={{ density: "compact", columnPinning: { right: ["actions"] } }}
          muiTableContainerProps={{ className: "orders-table-container" }}
          muiTableBodyCellProps={{ sx: { whiteSpace: "nowrap" } }}
          muiTableBodyRowProps={({ row }) => ({
            onClick: () => onOpen(row.original),
            onKeyDown: (e) => {
              if (e.key === "Enter" && e.target === e.currentTarget) onOpen(row.original);
            },
            tabIndex: 0,
            "aria-label": `Abrir OS #${row.original.id}`,
            sx: { cursor: "pointer" },
          })}
        />
      </div>
    );
  }

  return (
    <div className="service-order-list-container">
      <div className="list-header">
        <h2 style={{ fontSize: "18px", color: "var(--color-text-primary)" }}>Ordens de serviço</h2>
      </div>

      <div className="tabs-wrapper mb-3">
        <button
          className="tabs-nav-btn"
          onClick={() => scrollTabs("left")}
          disabled={!canScrollLeft}
          aria-label="Rolar abas para a esquerda"
        >
          <i className="bi bi-chevron-left"></i>
        </button>
        <div className="tabs-container" ref={tabsContainerRef} onScroll={checkTabsScroll} role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`tab ${activeTab === tab.key ? "active" : ""}`}
              onClick={() => goToTab(tab.key)}
              style={{ borderBottomColor: activeTab === tab.key ? tab.color : "transparent" }}
            >
              {tab.label}
              {tabCounts[tab.key] !== undefined && <span className="tab-count">({tabCounts[tab.key]})</span>}
            </button>
          ))}
        </div>
        <button
          className="tabs-nav-btn"
          onClick={() => scrollTabs("right")}
          disabled={!canScrollRight}
          aria-label="Rolar abas para a direita"
        >
          <i className="bi bi-chevron-right"></i>
        </button>
      </div>

      <div className="search-toggle-btn-container mb-3">
        <div className="orders-toolbar">
          <div className="orders-toolbar-field">
            <label>Visualização</label>
            <CustomSelect options={VIEW_OPTIONS} value={viewMode} onChange={changeView} placeholder="Visualização" />
          </div>
          <div className="orders-toolbar-field orders-toolbar-field--date">
            <label>{DATE_FILTER_LABELS[activeTab] || "Filtro de data"}</label>
            <InputDate
              selectedDate={parseLocalDate(params.data)}
              onDateChange={(date) => applyFilters({ data: toIsoDay(date) })}
              placeholderText="Todas as datas"
            />
          </div>
          <div className="orders-toolbar-field">
            <label>Ordenar por</label>
            <CustomSelect
              options={ORDERING_OPTIONS}
              value={params.ordem}
              onChange={(ordem) => applyFilters({ ordem })}
              placeholder="Ordenar por"
            />
          </div>
          <div className="orders-toolbar-field">
            <label>Itens por página</label>
            <CustomSelect
              options={PAGE_SIZE_OPTIONS}
              value={String(params.tam)}
              onChange={(tam) => applyFilters({ tam: Number(tam) })}
              placeholder="Itens por página"
            />
          </div>
          <Button
            variant="primary"
            text={showSearchPanel ? "Ocultar busca" : "Buscar"}
            iconName={showSearchPanel ? "x-circle" : "search"}
            iconPosition="left"
            onClick={() => setShowSearchPanel(!showSearchPanel)}
            className="orders-toolbar-search-toggle"
          />
        </div>
        {showSearchPanel && (
          <div className="search-panel mt-3">
            <div className="search-filters">
              <div className="search-field">
                <label htmlFor="search-text">Buscar</label>
                <input
                  id="search-text"
                  type="search"
                  placeholder="Nome, telefone, CPF, evento ou nº da OS"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
              </div>
              <div className="date-filters">
                <div className="date-field">
                  <label>Data inicial</label>
                  <InputDate
                    selectedDate={parseLocalDate(periodDraft.de)}
                    onDateChange={(date) => setPeriodDraft((d) => ({ ...d, de: toIsoDay(date) }))}
                    placeholderText="Selecione a data inicial"
                  />
                </div>
                <div className="date-field">
                  <label>Data final</label>
                  <InputDate
                    selectedDate={parseLocalDate(periodDraft.ate)}
                    onDateChange={(date) => setPeriodDraft((d) => ({ ...d, ate: toIsoDay(date) }))}
                    placeholderText="Selecione a data final"
                  />
                </div>
              </div>
            </div>
            <div className="search-actions">
              <Button variant="light" text="Limpar" iconName="x-circle" iconPosition="left" onClick={handleClearSearch} />
              <Button variant="primary" text="Buscar" iconName="search" iconPosition="left" onClick={handleSearch} />
            </div>
          </div>
        )}
      </div>

      <div className="list-content" aria-busy={loading}>
        {/* A refetch keeps the rows where they are; only this bar moves. */}
        <div className={`list-progress ${loading && showRows ? "is-active" : ""}`} aria-hidden="true"></div>
        {internalError && showRows && (
          <div className="list-inline-error" role="alert">
            <span>Não foi possível atualizar a lista. Os dados abaixo podem estar desatualizados.</span>
            <button type="button" onClick={reloadOrders}>
              Tentar novamente
            </button>
          </div>
        )}
        {content}

        {totalPages > 1 && (
          <div className="orders-pagination">
            <Pagination
              count={totalPages}
              page={Math.min(params.pagina, totalPages)}
              onChange={(event, value) => goToPage(value)}
              color="primary"
              showFirstButton
              showLastButton
            />
          </div>
        )}
      </div>

      {dialog?.type === "cancelar" && (
        <RefusalModal order={dialog.order} reasons={refusalReasons} onClose={closeDialog} onDone={reloadOrders} />
      )}
      {dialog?.type === "atendente" && (
        <AssignAttendantModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />
      )}
      {dialog?.type === "retirada" && <PickupModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />}
      {dialog?.type === "pagamento" && (
        <AddPaymentModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />
      )}
      {dialog?.type === "estorno" && <RefundModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />}
      {dialog?.type === "fase" && (
        <ChangePhaseModal order={dialog.order} phase={rowsTab} onClose={closeDialog} onDone={reloadOrders} />
      )}
      {printHost}
    </div>
  );
};

export default ServiceOrderList;
