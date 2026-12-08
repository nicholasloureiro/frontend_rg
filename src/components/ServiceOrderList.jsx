import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MaterialReactTable } from "material-react-table";
import { MRT_Localization_PT_BR } from "material-react-table/locales/pt-BR";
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
import { TABS, tabByKey, tabName, isLateInPhase, isReadOnly, bulkActionsFor, canLinkEvent } from "../utils/orderPhase";
import { tabForResult } from "../utils/orderSearch";
import { runBulk, splitPickupEligible, bulkSummary } from "../utils/bulk";
import { canBeAttendant } from "../utils/attendant";
import { decideRefuseOrCancel } from "../utils/refusal";
import {
  ORDERING_OPTIONS,
  PAGE_SIZES,
  parseOrderListParams,
  scrollKey,
  toApiFilters,
  withFilters,
  withFocus,
  withTab,
} from "../utils/orderListParams";
import { alertError, alertWarning, confirmDialog, toastSuccess } from "../utils/swal";
import Button from "./Button";
import InputDate from "./InputDate";
import CustomSelect from "./CustomSelect";
import OrderCard from "./orders/OrderCard";
import OrderRowActions from "./orders/OrderRowActions";
import OrderSearchBox from "./orders/OrderSearchBox";
import OrderPeriodFilter from "./orders/OrderPeriodFilter";
import RefusalModal from "./orders/RefusalModal";
import PickupModal from "./orders/PickupModal";
import AddPaymentModal from "./orders/AddPaymentModal";
import RefundModal from "./orders/RefundModal";
import AssignAttendantModal from "./orders/AssignAttendantModal";
import ChangePhaseModal from "./orders/ChangePhaseModal";
import UndoCancelModal from "./orders/UndoCancelModal";
import CancelOrderModal from "./osb/CancelOrderModal";
import GlobalOrderSearch from "./osb/GlobalOrderSearch";
import LinkEventModal from "./orders/LinkEventModal";
import EventLinkButton from "./orders/EventLinkButton";
import { useAuth } from "../hooks/useAuth";
import { useOrderPrinter } from "../hooks/useOrderPrinter";
import { useOrderListParams } from "../hooks/useOrderListParams";
import { useNewBackend } from "../hooks/useNewBackend";
import { supportsOrderSearch } from "../services/backendCapabilities";
import { searchOrders } from "../services/osExtrasService";

// What the per-phase date filter filters on (backend filter_date map).
const DATE_FILTER_LABELS = {
  PENDENTE: "Data do pedido",
  EM_PRODUCAO: "Data de produção",
  AGUARDANDO_RETIRADA: "Data de retirada",
  AGUARDANDO_DEVOLUCAO: "Data de devolução",
  // Atrasadas are late returns; the backend filters this tab on devolucao_date.
  ATRASADO: "Data de devolução",
  FINALIZADO: "Data de finalização",
  RECUSADA: "Data de recusa",
  CANCELADA: "Data de cancelamento",
};

// Which date column is the overdue one in each tab that can be late.
const LATE_DATE_COLUMN = {
  AGUARDANDO_RETIRADA: "retirada",
  AGUARDANDO_DEVOLUCAO: "devolucao",
  ATRASADO: "devolucao",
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
  const focusId = params.os;
  const newBackend = useNewBackend();

  const [orders, setOrders] = useState([]);
  // The phase the rows on screen belong to: a refetch of the same tab keeps
  // them visible, a tab switch must not show another phase's actions.
  const [rowsPhase, setRowsPhase] = useState(null);
  // Same idea for the single-OS view: the whole tab's rows must not flash
  // under "Mostrando a OS #12" while that one OS loads (and vice versa).
  const [rowsFocus, setRowsFocus] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [internalError, setInternalError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);
  const ordersRequest = useRef(null);
  const [tabCounts, setTabCounts] = useState({});
  const [dialog, setDialog] = useState(null);
  const [printingId, setPrintingId] = useState(null);
  const [viewMode, setViewMode] = useState(readView);
  const [showPeriod, setShowPeriod] = useState(Boolean(params.de || params.ate));
  // Same shape as material-react-table's rowSelection: { "<id>": true }.
  const [rowSelection, setRowSelection] = useState({});
  const [bulkRunning, setBulkRunning] = useState(false);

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

  // With eight phases the strip scrolls on narrow screens; the selected tab
  // (from the URL, "Ver na aba" or Back) must be the one in view. The counts
  // arrive after the first paint and widen every tab, so it is centred again
  // then; only the strip scrolls (scrollIntoView also moved the page).
  useEffect(() => {
    const container = tabsContainerRef.current;
    const active = container?.querySelector('[aria-selected="true"]');
    if (container && active) {
      const box = container.getBoundingClientRect();
      const tab = active.getBoundingClientRect();
      container.scrollLeft += tab.left + tab.width / 2 - (box.left + box.width / 2);
    }
    checkTabsScroll();
  }, [activeTab, tabCounts]);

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
        // A backend without the `id` filter answers with the whole tab; only
        // the OS asked for is shown, so the view never lies about what it is.
        setOrders(p.os ? rows.filter((row) => Number(row.id) === p.os) : rows);
        setRowsPhase(p.aba);
        setRowsFocus(p.os);
        setTotalPages(p.os ? 1 : data?.total_pages || 1);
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

  // A selection only makes sense for the rows it was made on: a new search or
  // filter that still shows a selected OS would otherwise keep it selected
  // without the attendant noticing.
  useEffect(() => {
    setRowSelection({});
  }, [paramsKey]);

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

  // Stable handlers so the memoised search box and period filter never
  // re-render with the list.
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const onSearch = useCallback((busca) => setParams(withFilters(paramsRef.current, { busca })), [setParams]);
  const onPeriod = useCallback(({ de, ate }) => setParams(withFilters(paramsRef.current, { de, ate })), [setParams]);
  const showWholeTab = () => setParams({ ...params, os: null }, { replace: false });

  // "Ver na aba" from the global search: that tab, filtered by the same term
  // (the `busca` URL param), so the attendant sees only those orders there.
  const onSearchGoToTab = useCallback(
    (tab, term) => setParams({ ...withTab(paramsRef.current, tab), busca: term || "" }, { replace: false }),
    [setParams]
  );

  const openOrder = useCallback(
    (order) => {
      try {
        sessionStorage.setItem(scrollKey(location.search), String(window.scrollY));
      } catch {
        // Without storage the list reopens at the top; nothing else breaks.
      }
      // The phase travels with the OS so its "Contrato" → "Editar" knows a
      // PENDENTE order must be saved as a draft (the detail has no phase).
      navigate(`/ordens/${order.id}`, {
        state: { from: location.search, phase: order.phase || rowsPhase || activeTab },
      });
    },
    [navigate, location.search, rowsPhase, activeTab]
  );

  // The detail has no phase; the tab tells the contract view whether the OS
  // is closed (read-only for staff) and which badge to show.
  const openContract = (order) => {
    try {
      sessionStorage.setItem(scrollKey(location.search), String(window.scrollY));
    } catch {
      // Without storage the list reopens at the top; nothing else breaks.
    }
    navigate(`/ordens/${order.id}/contrato`, {
      state: { from: location.search, phase: order.phase || rowsPhase || activeTab },
    });
  };

  // The OS left the tab it was linked to (returned, picked up…): the global
  // search knows its phase now, so the card is shown in the right tab.
  const [searchingAll, setSearchingAll] = useState(false);
  const findInAllTabs = async () => {
    const id = focusId;
    setSearchingAll(true);
    try {
      const { results } = await searchOrders(String(id), { pageSize: 10 });
      const hit = (results || []).find((r) => Number(r.id) === id);
      const tab = hit ? tabForResult(hit) : null;
      if (tab && tab !== activeTab && tabByKey(tab)) {
        setParams(withFocus(params, tab, id), { replace: false });
      } else if (hit) {
        // Found but not where the list looks for it: open the OS itself.
        openOrder(hit);
      } else {
        alertWarning("OS não encontrada", `Não encontramos a OS #${id} em nenhuma aba.`);
      }
    } catch (err) {
      console.error("Erro ao procurar a OS em todas as abas:", err);
      alertError("Não foi possível buscar", `Não foi possível procurar a OS #${id}. Tente novamente.`);
    } finally {
      setSearchingAll(false);
    }
  };

  // Card click, row click and "Editar" all go through here. An OS with no
  // attendant opens with the logged-in user preselected (OrdemServico); only
  // someone who cannot be the attendant is asked to choose one first.
  const handleEditOrder = async (order) => {
    const hasAttendant = Boolean(order.employee_name && order.employee_name.trim());
    // A finished or refused OS opens read-only: assigning an attendant would
    // write to a closed order just to look at it.
    if (hasAttendant || canBeAttendant(user) || isReadOnly(order)) {
      openOrder(order);
      return;
    }
    const result = await Swal.fire({
      title: "Atendente não definido",
      text: `A OS #${order.id} ainda não tem atendente. Escolha quem atende antes de editar.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Definir atendente",
      cancelButtonText: "Agora não",
      confirmButtonColor: "#1F3B4D",
      reverseButtons: true,
    });
    if (result.isConfirmed) setDialog({ type: "atendente", order });
  };

  const confirmAndRun = async ({ confirm, run, success, failure }) => {
    if (!(await confirmDialog(confirm))) return;
    try {
      await run();
      toastSuccess(success);
      reloadOrders();
    } catch (err) {
      console.error(err);
      alertError("Não foi possível concluir", failure(err));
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
      alertError("Não foi possível concluir", `Não foi possível gerar o PDF da OS #${order.id}. Tente novamente.`);
    } finally {
      setPrintingId(null);
    }
  };

  // Paid orders are cancelled under clause 3 (voucher); refuse/ answers 400
  // for them. The old backend has no cancel/, so it keeps refusing. Right
  // after the list opens the probe may still be running: wait for it rather
  // than guess "old backend" and send a paid order to refuse/.
  const openCancelDialog = async (order) => {
    const kind = decideRefuseOrCancel(order, rowsPhase || activeTab);
    const modern = newBackend ?? (await supportsOrderSearch());
    setDialog({ type: modern && kind === "cancelar" ? "cancelar-os" : "recusar", order });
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
      case "contrato":
        return openContract(order);
      case "cancelar":
        return openCancelDialog(order);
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

  // A result picked in the global search is shown as a card in the tab where
  // it lives, so the attendant picks the action there; opening the OS is the
  // result's own "Abrir OS". A phase with no tab (legacy rows) just opens.
  const onSearchShowOrder = useCallback(
    (result) => {
      const tab = tabForResult(result);
      if (tabByKey(tab)) setParams(withFocus(paramsRef.current, tab, Number(result.id)), { replace: false });
      else onOpen(result);
    },
    [setParams, onOpen]
  );

  const closeDialog = () => setDialog(null);

  const onToggleSelect = useCallback(
    (id) =>
      setRowSelection((current) => {
        const key = String(id);
        const next = { ...current };
        if (next[key]) delete next[key];
        else next[key] = true;
        return next;
      }),
    []
  );

  const selectedOrders = orders.filter((o) => rowSelection[String(o.id)]);

  const BULK_RUNS = {
    produzidas: {
      fn: (id) => serviceOrderService.markAsReady(id),
      title: (n) => `Marcar ${n} OS como produzidas?`,
      text: "Elas vão para Aguardando retirada.",
    },
    devolvidas: {
      fn: (id) => serviceOrderService.finishServiceOrder(id),
      title: (n) => `Marcar ${n} OS como devolvidas?`,
      text: "Elas vão para Finalizadas.",
    },
    retiradas: {
      fn: (id) => serviceOrderService.pickUpServiceOrder(id, null),
      title: (n) => `Marcar ${n} OS como retiradas?`,
      text: "Elas vão para Aguardando devolução.",
    },
    imprimir: {
      fn: (id) => printOrder(id),
      title: (n) => `Imprimir ${n} OS?`,
      text: "Cada OS gera um PDF com as duas vias.",
      // One off-screen preview at a time.
      concurrency: 1,
      refetch: false,
    },
  };

  const runBulkAction = async (action) => {
    const run = BULK_RUNS[action.id];
    if (!run || selectedOrders.length === 0 || bulkRunning) return;
    let targets = selectedOrders;
    let skipped = [];
    if (action.id === "retiradas") {
      ({ eligible: targets, skipped } = splitPickupEligible(selectedOrders));
      if (targets.length === 0) {
        alertWarning(
          "Nenhuma OS quitada na seleção",
          "Todas as selecionadas têm saldo a receber: abra individualmente para receber o restante."
        );
        return;
      }
    }
    const skippedNote = skipped.length
      ? ` ${skipped.length === 1 ? "A OS" : "As OS"} ${skipped.map((o) => `#${o.id}`).join(", ")} ${
          skipped.length === 1 ? "tem" : "têm"
        } saldo a receber e fica${skipped.length === 1 ? "" : "m"} de fora: abra individualmente para receber o restante.`
      : "";
    const confirmed = await confirmDialog({
      title: run.title(targets.length),
      text: `${run.text}${skippedNote}`,
      confirmText: action.label,
    });
    if (!confirmed) return;

    setBulkRunning(true);
    const result = await runBulk(
      targets.map((o) => o.id),
      run.fn,
      { concurrency: run.concurrency || 3 }
    );
    setBulkRunning(false);
    result.failed.forEach((f) => console.error(`Ação em lote falhou na OS #${f.id}:`, f.error));

    const summary = bulkSummary(result, { skipped });
    if (summary.icon === "success") toastSuccess(summary.title);
    else Swal.fire({ icon: summary.icon, title: summary.title, text: summary.text, confirmButtonText: "Entendi", confirmButtonColor: "#1F3B4D" });

    setRowSelection({});
    if (run.refetch !== false) reloadOrders();
  };

  // Only the date that is overdue in the phase on screen turns red: the
  // pickup date while waiting for pickup, the return date while waiting for
  // the return and in Atrasadas (which are late returns).
  const lateIn = useCallback(
    (order, column) => {
      const tab = rowsPhase || activeTab;
      return LATE_DATE_COLUMN[tab] === column && isLateInPhase(order, tab);
    },
    [rowsPhase, activeTab]
  );

  const columns = useMemo(
    () => [
      { accessorKey: "id", header: "OS", size: 70, Cell: ({ cell }) => `#${cell.getValue()}` },
      { accessorFn: (row) => formatDateBR(row.order_date), id: "atendimento", header: "Atendimento", size: 110 },
      // Only the Canceladas tab has a cancellation date; it sits up front so
      // it is visible without scrolling the table sideways.
      ...((rowsPhase || activeTab) === "CANCELADA"
        ? [
            {
              accessorFn: (row) => formatDateBR(row.data_cancelamento),
              id: "cancelamento",
              header: "Cancelada em",
              size: 110,
            },
          ]
        : []),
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
        Cell: ({ cell, row }) => (
          <span className="cell-event">
            <Truncated text={cell.getValue()} />
            {canLinkEvent(rowsPhase || activeTab) && <EventLinkButton order={row.original} onAction={onAction} />}
          </span>
        ),
      },
      {
        accessorFn: (row) => formatDateBR(row.retirada_date),
        id: "retirada",
        header: "Retirada",
        size: 100,
        Cell: ({ cell, row }) => (
          <span className={lateIn(row.original, "retirada") ? "cell-late" : ""}>{cell.getValue()}</span>
        ),
      },
      {
        accessorFn: (row) => formatDateBR(row.devolucao_date),
        id: "devolucao",
        header: "Devolução",
        size: 100,
        Cell: ({ cell, row }) => (
          <span className={lateIn(row.original, "devolucao") ? "cell-late" : ""}>{cell.getValue()}</span>
        ),
      },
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
    [rowsPhase, activeTab, isAdministrator, printingId, onAction, lateIn]
  );

  const showRows = rowsPhase === activeTab && rowsFocus === focusId && orders.length > 0;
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
  } else if (!showRows && focusId) {
    content = (
      <div className="empty-state">
        <h3>
          A OS #{focusId} não está mais em {tabName(activeTab)}.
        </h3>
        <div className="orders-focus-actions">
          {newBackend !== false && (
            <Button
              variant="primary"
              text={searchingAll ? "Buscando..." : "Buscar em todas as abas"}
              iconName="search"
              iconPosition="left"
              onClick={findInAllTabs}
              disabled={searchingAll}
              style={{ width: "fit-content" }}
            />
          )}
          <Button
            variant="light"
            text="Ver a aba inteira"
            iconName="list-ul"
            iconPosition="left"
            onClick={showWholeTab}
            style={{ width: "fit-content" }}
          />
        </div>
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
  } else if (viewMode === "cards" || focusId) {
    // One OS is shown as a card even in table view: the card carries the
    // tab's actions in full, which is what the attendant came for.
    content = (
      <div className="orders-grid">
        {orders.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            phase={rowsTab}
            isAdmin={isAdministrator}
            late={isLateInPhase(order, rowsTab)}
            busyAction={printingId === order.id ? "imprimir" : undefined}
            selected={Boolean(rowSelection[String(order.id)])}
            onToggleSelect={onToggleSelect}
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
          enableRowSelection
          state={{ rowSelection }}
          onRowSelectionChange={setRowSelection}
          // MRT puts its localization text on the checkbox root and tooltip,
          // not only on the input; without both overrides English leaks out.
          localization={MRT_Localization_PT_BR}
          muiSelectCheckboxProps={({ row }) => {
            const label = row ? `Selecionar OS #${row.original.id}` : "Selecionar todas da página";
            return {
              onClick: (e) => e.stopPropagation(),
              title: label,
              "aria-label": label,
              inputProps: { "aria-label": label },
            };
          }}
          muiSelectAllCheckboxProps={{
            title: "Selecionar todas da página",
            "aria-label": "Selecionar todas da página",
            inputProps: { "aria-label": "Selecionar todas da página" },
          }}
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
      <div className="orders-search-row mb-3">
        {newBackend === false ? (
          // The old backend has no service-orders/search/: keep the per-tab box.
          <OrderSearchBox value={params.busca} onSubmit={onSearch} />
        ) : (
          <GlobalOrderSearch onSelect={onSearchShowOrder} onOpen={onOpen} onGoToTab={onSearchGoToTab} />
        )}
        {newBackend !== false && params.busca && (
          <p className="orders-filter-note" role="status">
            <span>
              Só as OS com &quot;{params.busca}&quot; nesta aba.
            </span>
            <button type="button" className="orders-filter-clear" onClick={() => applyFilters({ busca: "" })}>
              Mostrar todas
            </button>
          </p>
        )}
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
            variant="light"
            text={params.de || params.ate ? "Período (ativo)" : "Período"}
            iconName="calendar-range"
            iconPosition="left"
            onClick={() => setShowPeriod(!showPeriod)}
            className="orders-toolbar-search-toggle"
            aria-expanded={showPeriod}
          />
        </div>
        {showPeriod && <OrderPeriodFilter de={params.de} ate={params.ate} onApply={onPeriod} />}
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
        {focusId && showRows && (
          <p className="orders-filter-note orders-focus-note" role="status">
            <span>
              Mostrando a OS #{focusId} em {tabName(activeTab)}
            </span>
            <button type="button" className="orders-filter-clear" onClick={showWholeTab}>
              Ver a aba inteira
            </button>
          </p>
        )}
        {selectedOrders.length > 0 && showRows && (
          <div className="bulk-bar" role="region" aria-label="Ações em lote">
            <strong>
              {selectedOrders.length} {selectedOrders.length === 1 ? "selecionada" : "selecionadas"}
            </strong>
            <div className="bulk-bar-actions">
              {bulkActionsFor(rowsTab).map((action) => (
                <button
                  key={action.id}
                  type="button"
                  className="order-action order-action--default"
                  onClick={() => runBulkAction(action)}
                  disabled={bulkRunning}
                >
                  {action.label}
                </button>
              ))}
              <button
                type="button"
                className="bulk-bar-clear"
                onClick={() => setRowSelection({})}
                disabled={bulkRunning}
              >
                Limpar seleção
              </button>
            </div>
            {bulkRunning && <span className="bulk-bar-status">Processando...</span>}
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

      {dialog?.type === "recusar" && <RefusalModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />}
      <CancelOrderModal
        open={dialog?.type === "cancelar-os"}
        orderId={dialog?.order?.id}
        clientName={capitalizeText(dialog?.order?.client?.name || "")}
        fallbackPaid={dialog?.order?.advance_payment}
        isAdmin={isAdministrator}
        onClose={closeDialog}
        onCancelled={(resp) => {
          const id = dialog.order.id;
          closeDialog();
          const credit = toNumber(resp?.voucher?.amount);
          toastSuccess(credit > 0 ? `OS #${id} cancelada · crédito de ${money(credit)}` : `OS #${id} cancelada`);
          reloadOrders();
        }}
      />
      {dialog?.type === "evento" && (
        <LinkEventModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />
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
      {dialog?.type === "desfazer" && (
        <UndoCancelModal order={dialog.order} onClose={closeDialog} onDone={reloadOrders} />
      )}
      {printHost}
    </div>
  );
};

export default ServiceOrderList;
