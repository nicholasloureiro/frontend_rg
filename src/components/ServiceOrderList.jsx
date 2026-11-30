import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { MaterialReactTable } from "material-react-table";
import { Pagination } from "@mui/material";
import Swal from "sweetalert2";
import { serviceOrderService } from "../services/serviceOrderService";
import "../styles/ServiceOrderList.css";
import { capitalizeText } from "../utils/capitalizeText";
import { mascaraTelefoneInternacional } from "../utils/Mascaras";
import { orderHasPayment } from "../utils/orderHasPayment";
import { formatDateBR } from "../utils/dateTime";
import { formatCurrency } from "../utils/format";
import { toNumber } from "../utils/money";
import { TABS, tabByKey } from "../utils/orderPhase";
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

const ORDERING_OPTIONS = [
  { value: "-id", label: "Mais recentes" },
  { value: "id", label: "Mais antigos" },
  { value: "-total_value", label: "Maior valor" },
  { value: "total_value", label: "Menor valor" },
  { value: "renter__name", label: "Cliente A-Z" },
  { value: "-renter__name", label: "Cliente Z-A" },
  { value: "retirada_date", label: "Retirada (crescente)" },
  { value: "-retirada_date", label: "Retirada (decrescente)" },
  { value: "devolucao_date", label: "Devolução (crescente)" },
  { value: "-devolucao_date", label: "Devolução (decrescente)" },
];

// What the date filter beside the view selector filters on, per phase.
const DATE_FILTER_LABELS = {
  PENDENTE: "Data do Pedido",
  EM_PRODUCAO: "Data de Produção",
  AGUARDANDO_RETIRADA: "Data de Retirada",
  AGUARDANDO_DEVOLUCAO: "Data de Devolução",
  ATRASADO: "Data de Retirada",
  FINALIZADO: "Data de Finalização",
  RECUSADA: "Data de Recusa",
};

const formatDateForApi = (date) => {
  if (!date) return null;
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const money = (value) => formatCurrency(toNumber(value));

const ServiceOrderList = ({ error }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdministrator = user?.person?.person_type?.type === "ADMINISTRADOR";
  const { printOrder, printHost } = useOrderPrinter();

  const [activeTab, setActiveTab] = useState("PENDENTE");
  const [orders, setOrders] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const ordersRequest = useRef(null);
  const [loading, setLoading] = useState(false);
  const [internalError, setInternalError] = useState(null);
  const [refusalReasons, setRefusalReasons] = useState([]);
  const [tabCounts, setTabCounts] = useState({});
  // Which dialog is open and for which order; each dialog owns its fields.
  const [dialog, setDialog] = useState(null);
  const [printingId, setPrintingId] = useState(null);

  const [showSearchPanel, setShowSearchPanel] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [initialDate, setInitialDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [viewMode, setViewMode] = useState("cards");
  const [dateFilter, setDateFilter] = useState(null);
  const [ordering, setOrdering] = useState("-id");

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

  const buildFiltersFromState = () => {
    const filters = {};
    if (searchText && searchText.trim()) filters.search = searchText.trim();
    if (initialDate) filters.initial_date = formatDateForApi(initialDate);
    if (endDate) filters.end_date = formatDateForApi(endDate);
    if (ordering) filters.ordering = ordering;
    if (dateFilter) filters.filter_date = formatDateForApi(dateFilter);
    return filters;
  };

  const fetchOrders = async (phase, filters = {}, page = 1, orderingParam = null) => {
    // Só a última busca vale: uma resposta lenta não pode sobrescrever a aba atual
    ordersRequest.current?.abort();
    const request = new AbortController();
    ordersRequest.current = request;

    setLoading(true);
    setInternalError(null);
    try {
      const data = await serviceOrderService.searchServiceOrders(
        phase,
        { ...filters, page, page_size: pageSize, ordering: orderingParam || ordering },
        { signal: request.signal }
      );
      if (data && typeof data === "object" && Array.isArray(data.results)) {
        setOrders(data.results);
        setCurrentPage(data.page || page);
        setTotalPages(data.total_pages || 1);
        setPageSize(data.page_size || pageSize);
      } else {
        setOrders(Array.isArray(data) ? data : []);
        setCurrentPage(1);
        setTotalPages(1);
        setPageSize(Array.isArray(data) ? data.length : pageSize);
      }
    } catch (err) {
      if (err.code === "ERR_CANCELED") return;
      // A última linha da última página saiu da lista: volta uma página
      if (err.response?.status === 404 && page > 1) {
        await fetchOrders(phase, filters, page - 1, orderingParam);
        return;
      }
      setInternalError("Erro ao carregar ordens de serviço");
      console.error("Erro:", err);
    } finally {
      if (ordersRequest.current === request) setLoading(false);
    }
  };

  const fetchTabCounts = async () => {
    try {
      setTabCounts(await serviceOrderService.getPhaseCounts());
    } catch (err) {
      console.error("Erro ao carregar contagem de ordens:", err);
    }
  };

  // Recarrega depois de uma ação, mantendo filtros e página, e atualiza as abas
  const reloadOrders = () => {
    fetchOrders(activeTab, buildFiltersFromState(), currentPage);
    fetchTabCounts();
  };

  useEffect(() => {
    setCurrentPage(1);
    fetchOrders(activeTab);
    return () => ordersRequest.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a tab change starts a fresh fetch here
  }, [activeTab]);

  useEffect(() => {
    fetchTabCounts();
    serviceOrderService
      .getRefusalReasons()
      .then((data) => setRefusalReasons(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Erro ao carregar motivos de recusa:", err));
  }, []);

  const handleTabChange = (tabKey) => {
    setActiveTab(tabKey);
    setSearchText("");
    setInitialDate(null);
    setEndDate(null);
    setDateFilter(null);
    setOrdering("-id");
  };

  const handleOrderingChange = (newOrdering) => {
    setOrdering(newOrdering);
    setCurrentPage(1);
    fetchOrders(activeTab, { ...buildFiltersFromState(), ordering: newOrdering }, 1, newOrdering);
  };

  const handleDateFilterChange = (newDate) => {
    setDateFilter(newDate);
    setCurrentPage(1);
    const filters = buildFiltersFromState();
    delete filters.filter_date;
    if (newDate) filters.filter_date = formatDateForApi(newDate);
    fetchOrders(activeTab, filters, 1);
  };

  const handleSearch = async () => {
    setIsSearching(true);
    setCurrentPage(1);
    await fetchOrders(activeTab, buildFiltersFromState(), 1);
    setIsSearching(false);
  };

  const handleClearSearch = async () => {
    setSearchText("");
    setInitialDate(null);
    setEndDate(null);
    setCurrentPage(1);
    await fetchOrders(activeTab, { ordering }, 1);
  };

  const handleOrderClick = useCallback((order) => navigate(`/ordens/${order.id}`), [navigate]);

  const handleEditOrder = (order) => {
    if (!order.employee_name || order.employee_name.trim() === "") {
      Swal.fire({
        title: "Atendente não definido",
        text: "Por favor, defina um atendente antes de editar esta ordem de serviço.",
        icon: "warning",
        confirmButtonColor: "#0095e2",
        confirmButtonText: "OK",
      });
      return;
    }
    navigate(`/ordens/${order.id}`);
  };

  const confirmAndRun = async ({ confirm, run, success, failure }) => {
    const result = await Swal.fire({
      icon: "question",
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      reverseButtons: true,
      ...confirm,
    });
    if (!result.isConfirmed) return;
    try {
      await run();
      await Swal.fire({ icon: "success", ...success });
      reloadOrders();
    } catch (err) {
      console.error(err);
      await Swal.fire({ title: "Erro!", icon: "error", confirmButtonColor: "#f44336", ...failure(err) });
    }
  };

  const handleMarkAsReturned = (order) =>
    confirmAndRun({
      confirm: {
        title: "Confirmar devolução",
        text: `Deseja marcar a ordem de serviço #${order.id} como devolvida?`,
        confirmButtonColor: "#4caf50",
        confirmButtonText: "Sim, marcar como devolvida",
      },
      run: () => serviceOrderService.finishServiceOrder(order.id),
      success: { title: "Sucesso!", text: "Ordem de serviço marcada como devolvida.", confirmButtonColor: "#4caf50" },
      failure: () => ({ text: "Não foi possível marcar a ordem como devolvida. Tente novamente." }),
    });

  const handleMarkAsReady = (order) =>
    confirmAndRun({
      confirm: {
        title: "Confirmar produção",
        text: `Deseja marcar a ordem de serviço #${order.id} como produzida?`,
        confirmButtonColor: "#1F3B4D",
        confirmButtonText: "Sim, marcar como produzida",
      },
      run: () => serviceOrderService.markAsReady(order.id),
      success: { title: "Sucesso!", text: "Ordem de serviço marcada como produzida.", confirmButtonColor: "#1F3B4D" },
      failure: () => ({ text: "Não foi possível marcar a ordem como produzida. Tente novamente." }),
    });

  const handleReturnToPending = (order) =>
    confirmAndRun({
      confirm: {
        title: "Retornar OS para PENDENTE",
        text: `Deseja retornar a ordem de serviço #${order.id} para o status PENDENTE?`,
        confirmButtonColor: "#3085d6",
        confirmButtonText: "Sim, retornar",
      },
      run: () => serviceOrderService.returnToPending(order.id),
      success: { title: "Sucesso!", text: "Ordem retornada para PENDENTE.", timer: 2000, showConfirmButton: false },
      failure: (err) => ({ text: err.response?.data?.message || "Erro ao retornar ordem para pendente." }),
    });

  const handleDeleteOrder = (order) =>
    confirmAndRun({
      confirm: {
        title: "Deletar Ordem de Serviço",
        text: `Tem certeza que deseja deletar permanentemente a ordem de serviço #${order.id}? Esta ação não pode ser desfeita.${
          orderHasPayment(order)
            ? ` Atenção: esta OS tem ${money(order.advance_payment)} pagos, e esse valor sairá do Financeiro.`
            : ""
        }`,
        icon: "warning",
        confirmButtonColor: "#d33",
        confirmButtonText: "Sim, deletar",
      },
      run: () => serviceOrderService.deleteServiceOrder(order.id),
      success: {
        title: "Deletada!",
        text: `A ordem de serviço #${order.id} foi deletada com sucesso.`,
        timer: 2000,
        showConfirmButton: false,
      },
      failure: (err) => ({
        title: "Erro",
        text:
          err.response?.status === 403
            ? "Você não tem permissão para deletar esta ordem de serviço."
            : err.response?.status === 400
            ? err.response?.data?.message || "Esta ordem de serviço não pode ser deletada."
            : "Não foi possível deletar a ordem de serviço. Tente novamente.",
      }),
    });

  const handlePrint = async (order) => {
    setPrintingId(order.id);
    try {
      await printOrder(order.id);
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      Swal.fire({
        icon: "error",
        title: "Erro!",
        text: `Não foi possível gerar o PDF da OS #${order.id}. Tente novamente.`,
        timer: 3000,
        showConfirmButton: false,
      });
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
  // Cards are memoised; a stable callback keeps them from re-rendering.
  const actionRef = useRef(handleAction);
  actionRef.current = handleAction;
  const onAction = useCallback((...args) => actionRef.current(...args), []);

  const closeDialog = () => setDialog(null);

  const materialTable = useMemo(() => {
    const cols = [
      { accessorKey: "id", header: "OS", Cell: ({ cell }) => `#${cell.getValue()}` },
      { accessorFn: (row) => capitalizeText(row.client?.name || "-"), id: "client", header: "Cliente" },
      {
        accessorFn: (row) =>
          row.client?.contacts?.[0]?.phone ? mascaraTelefoneInternacional(row.client.contacts[0].phone) : "-",
        id: "phone",
        header: "Telefone",
      },
      { accessorFn: (row) => (row.event_name ? capitalizeText(row.event_name) : "-"), id: "event", header: "Evento" },
      {
        accessorFn: (row) => formatDateBR(row.retirada_date),
        id: "retirada",
        header: "Retirada",
        Cell: ({ cell, row }) => (
          <span style={{ color: row.original.esta_atrasada ? "red" : "inherit" }}>{cell.getValue()}</span>
        ),
      },
      { accessorFn: (row) => formatDateBR(row.devolucao_date), id: "devolucao", header: "Devolução" },
      { accessorFn: (row) => capitalizeText(row.renter_role) || "-", id: "papel_evento", header: "Papel no Evento" },
      {
        accessorFn: (row) => (row.employee_name ? capitalizeText(row.employee_name) : "-"),
        id: "atendente",
        header: "Atendente",
      },
      { accessorFn: (row) => money(row.total_value), id: "total", header: "Total" },
      { accessorFn: (row) => money(row.advance_payment), id: "sinal", header: "Sinal" },
      { accessorFn: (row) => money(row.remaining_payment), id: "restante", header: "Restante" },
      {
        id: "actions",
        header: "Ações",
        enableSorting: false,
        Cell: ({ row }) => (
          <OrderRowActions
            order={row.original}
            phase={activeTab}
            isAdmin={isAdministrator}
            layout="table"
            busyAction={printingId === row.original.id ? "imprimir" : undefined}
            onAction={onAction}
          />
        ),
      },
    ];

    return (
      <div className="orders-table-wrapper">
        <MaterialReactTable
          columns={cols}
          data={orders}
          enableSorting={false}
          enablePagination={false}
          enableBottomToolbar={false}
          muiTableBodyRowProps={({ row }) => ({
            onClick: () => handleOrderClick(row.original),
            sx: { cursor: "pointer" },
          })}
        />
      </div>
    );
  }, [orders, activeTab, isAdministrator, printingId, onAction, handleOrderClick]);

  const activeTabInfo = tabByKey(activeTab);

  return (
    <div className="service-order-list-container">
      <div className="list-header">
        <h2 style={{ fontSize: "18px", color: "var(--color-text-primary)" }}>
          Ordens de Serviço
          {loading && (
            <span style={{ fontSize: "14px", color: "var(--color-text-secondary)", marginLeft: "8px", fontWeight: "normal" }}>
              (Carregando...)
            </span>
          )}
        </h2>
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
        <div className="tabs-container" ref={tabsContainerRef} onScroll={checkTabsScroll}>
          {TABS.map((tab) => (
            <button
              key={tab.key}
              className={`tab ${activeTab === tab.key ? "active" : ""}`}
              onClick={() => handleTabChange(tab.key)}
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
        <div className="search-toggle-btn-container-content d-flex justify-content-end">
          <div style={{ display: "flex", gap: "12px", alignItems: "flex-end", marginRight: "auto" }}>
            <div>
              <label>Modo de visualização</label>
              <CustomSelect
                options={[
                  { value: "cards", label: "Cards" },
                  { value: "table", label: "Lista" },
                ]}
                value={viewMode}
                onChange={setViewMode}
                placeholder="Visualização"
              />
            </div>
            <div style={{ width: 180 }}>
              <label>{DATE_FILTER_LABELS[activeTab] || "Filtro de data"}</label>
              <InputDate selectedDate={dateFilter} onDateChange={handleDateFilterChange} placeholderText="Todas as datas" />
            </div>
            <div style={{ width: 180 }}>
              <label>Ordenar por</label>
              <CustomSelect
                options={ORDERING_OPTIONS}
                value={ordering}
                onChange={handleOrderingChange}
                placeholder="Ordenar por"
              />
            </div>
          </div>
          <Button
            variant="primary"
            text={showSearchPanel ? "Ocultar Busca" : "Buscar"}
            iconName={showSearchPanel ? "x-circle" : "search"}
            iconPosition="left"
            onClick={() => setShowSearchPanel(!showSearchPanel)}
            style={{ width: "fit-content", height: "min-content", marginTop: "auto", marginBottom: "auto" }}
          />
        </div>
        {showSearchPanel && (
          <div className="search-panel mt-3">
            <div className="search-filters">
              <div className="search-field">
                <label htmlFor="search-text">Buscar por texto:</label>
                <input
                  id="search-text"
                  type="text"
                  placeholder="Digite nome do cliente, evento, recepcionista..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                />
              </div>
              <div className="date-filters">
                <div className="date-field">
                  <label htmlFor="initial-date">Data inicial:</label>
                  <InputDate selectedDate={initialDate} onDateChange={setInitialDate} placeholderText="Selecione a data inicial" />
                </div>
                <div className="date-field">
                  <label htmlFor="end-date">Data final:</label>
                  <InputDate selectedDate={endDate} onDateChange={setEndDate} placeholderText="Selecione a data final" />
                </div>
              </div>
            </div>
            <div className="search-actions">
              <Button
                variant="light"
                text="Limpar"
                iconName="x-circle"
                iconPosition="left"
                onClick={handleClearSearch}
                disabled={isSearching || loading}
              />
              <Button
                variant="primary"
                text="Buscar"
                iconName="search"
                iconPosition="left"
                onClick={handleSearch}
                disabled={isSearching || loading}
              />
            </div>
          </div>
        )}
      </div>

      <div className="list-content">
        {loading ? (
          <div className="loading-container">
            <div className="loading-spinner" style={{ color: "var(--color-accent)" }}></div>
            <p>Carregando ordens de serviço...</p>
          </div>
        ) : error || internalError ? (
          <div className="error-state-service-order">
            <i className="bi bi-exclamation-triangle"></i>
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
        ) : orders.length === 0 ? (
          <div className="empty-state">
            <h3>Nenhuma ordem encontrada</h3>
            <p>{activeTabInfo?.empty}</p>
          </div>
        ) : viewMode === "cards" ? (
          <div className="orders-grid">
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                phase={activeTab}
                isAdmin={isAdministrator}
                late={!!order.esta_atrasada}
                busyAction={printingId === order.id ? "imprimir" : undefined}
                onOpen={handleOrderClick}
                onAction={onAction}
              />
            ))}
          </div>
        ) : (
          materialTable
        )}

        <div className="orders-pagination">
          <Pagination
            count={totalPages}
            page={currentPage}
            onChange={(event, value) => {
              setCurrentPage(value);
              fetchOrders(activeTab, buildFiltersFromState(), value);
            }}
            color="primary"
            disabled={loading}
            showFirstButton
            showLastButton
          />
        </div>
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
        <ChangePhaseModal order={dialog.order} phase={activeTab} onClose={closeDialog} onDone={reloadOrders} />
      )}
      {printHost}
    </div>
  );
};

export default ServiceOrderList;
