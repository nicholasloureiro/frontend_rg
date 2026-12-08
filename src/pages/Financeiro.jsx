import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createRoot } from 'react-dom/client';
import Pagination from '@mui/material/Pagination';
import { formatCurrency } from '../utils/format';
import '../styles/Financeiro.css';
import { getFinanceSummary, postVirtualPayment } from '../services/financeService';
import { serviceOrderService } from '../services/serviceOrderService';
import { clientService } from '../services/clientService';
import { useAuth } from '../hooks/useAuth';
import Header from '../components/Header';
import InputDate from '../components/InputDate';
import Button from '../components/Button';
import { capitalizeText } from '../utils/capitalizeText';
import { toNumber } from '../utils/money';
import { formatDateBR, formatTimeBR, todaySaoPaulo, toLocalIsoDate, parseLocalDate } from '../utils/dateTime';
import {
  INSTALLMENT_OPTIONS,
  normalizePaymentMethod,
  paymentMethodLabel,
  paymentMethodFilterOptions,
  paymentMethodOptions,
} from '../utils/paymentMethods';
import {
  buildPaymentEntryPatch,
  entryDateParts,
  heroFigures,
  methodCards,
  methodFromParam,
  normalizeFinanceSummary,
  transactionKey,
} from '../utils/financeTransactions';
import { apiErrorMessage } from '../utils/apiError';
import { appSwal, confirmDestructive, escapeHtml } from '../utils/swal';

const methodAccentClass = {
  dinheiro: 'cash',
  pix: 'pix',
  credito: 'card',
  debito: 'card',
  transferencia: 'transfer',
};

const typeLabels = {
  sinal: 'Sinal',
  restante: 'Restante',
  indenizacao: 'Indenização',
  estorno: 'Estorno',
  parcial: 'Parcial',
  voucher: 'Voucher',
};

const formatTransactionType = (type) => {
  if (!type) return '—';
  return typeLabels[type.toLowerCase()] || type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
};

const formatISODate = (dateObj) => toLocalIsoDate(dateObj);

const getMonthRange = (value) => {
  if (!value || !value.includes('-')) return { start_date: null, end_date: null };
  const [year, month] = value.split('-').map(Number);
  if (Number.isNaN(year) || Number.isNaN(month)) return { start_date: null, end_date: null };
  return {
    start_date: formatISODate(new Date(year, month - 1, 1)),
    end_date: formatISODate(new Date(year, month, 0)),
  };
};

const fieldStyle = {
  width: '100%',
  padding: '8px 12px',
  border: '2px solid var(--color-border)',
  borderRadius: '8px',
  fontSize: '16px',
  minHeight: '44px',
  background: '#fff',
  color: '#1f2937',
};
const labelStyle = { display: 'block', marginBottom: '6px', fontWeight: 'bold', fontSize: '14px' };

// Rendered inside SweetAlert via createRoot; values flow out through `sink`
// because preConfirm runs outside React.
const ManualPaymentForm = ({ sink, allowParcelas }) => {
  const [tipoPagamento, setTipoPagamento] = useState('');
  const [valor, setValor] = useState('');
  const [formaPagamento, setFormaPagamento] = useState('');
  const [parcelas, setParcelas] = useState('1');
  const [data, setData] = useState(sink.data);
  const [selectedClient, setSelectedClient] = useState(null);
  const [clientSearch, setClientSearch] = useState('');
  const [clientOptions, setClientOptions] = useState([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [observacoes, setObservacoes] = useState('');

  useEffect(() => {
    Object.assign(sink, { tipoPagamento, valor, formaPagamento, parcelas, data, selectedClient, observacoes });
  }, [sink, tipoPagamento, valor, formaPagamento, parcelas, data, selectedClient, observacoes]);

  useEffect(() => {
    if (clientSearch.length < 2) {
      setClientOptions([]);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoadingClients(true);
      try {
        const response = await clientService.listarTodos({ search: clientSearch, page_size: 10 });
        const clients = response.clients || response.results || response || [];
        if (!cancelled) {
          setClientOptions(clients.map((client) => ({
            value: client.id,
            label: client.name || client.full_name || `${client.first_name || ''} ${client.last_name || ''}`.trim(),
          })));
        }
      } catch (error) {
        console.error('Erro ao buscar clientes:', error);
        if (!cancelled) setClientOptions([]);
      } finally {
        if (!cancelled) setLoadingClients(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clientSearch]);

  const isIndenizacao = tipoPagamento === 'indenizacao';
  const parsed = toNumber(valor);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', width: 'min(400px, 100%)', margin: '0 auto' }}>
      <div>
        <label htmlFor="manual-tipo" style={labelStyle}>Tipo de pagamento</label>
        <select id="manual-tipo" value={tipoPagamento} onChange={(e) => setTipoPagamento(e.target.value)} style={fieldStyle}>
          <option value="">Selecione o tipo</option>
          <option value="sinal">Sinal</option>
          <option value="restante">Restante</option>
          <option value="indenizacao">Indenização</option>
          <option value="estorno">Estorno</option>
        </select>
      </div>

      <div>
        <label htmlFor="manual-cliente" style={labelStyle}>Cliente</label>
        {selectedClient ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', border: '2px solid var(--color-accent)', borderRadius: '8px', backgroundColor: '#f8f9fa' }}>
            <span style={{ fontSize: '14px' }}>
              {selectedClient.label}
              {selectedClient.isCustom && <span style={{ marginLeft: '8px', fontSize: '12px', color: '#555' }}>(nome manual)</span>}
            </span>
            <button
              type="button"
              aria-label="Trocar cliente"
              onClick={() => { setSelectedClient(null); setClientSearch(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', color: '#555', minWidth: '44px', minHeight: '44px' }}
            >
              ×
            </button>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <input
              id="manual-cliente"
              type="text"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              placeholder="Digite para buscar cliente..."
              autoComplete="off"
              style={fieldStyle}
            />
            {loadingClients && (
              <div style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', fontSize: '12px', color: '#555' }}>Buscando...</div>
            )}
            {clientSearch.length >= 2 && !loadingClients && (
              <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0, border: '1px solid var(--color-border)', borderRadius: '8px', maxHeight: '200px', overflowY: 'auto', background: '#fff' }}>
                {clientOptions.map((option) => (
                  <li key={option.value}>
                    <button
                      type="button"
                      onClick={() => { setSelectedClient(option); setClientSearch(''); setClientOptions([]); }}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', borderBottom: '1px solid #eee', background: 'transparent', fontSize: '14px', cursor: 'pointer' }}
                    >
                      {option.label}
                    </button>
                  </li>
                ))}
                {clientOptions.length === 0 && (
                  <li style={{ padding: '10px 12px', fontSize: '14px', color: '#555', borderBottom: '1px solid #eee' }}>Nenhum cliente encontrado</li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={() => { setSelectedClient({ value: null, label: clientSearch.trim(), isCustom: true }); setClientSearch(''); setClientOptions([]); }}
                    style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: 'transparent', fontSize: '14px', cursor: 'pointer', color: 'var(--color-accent)', fontWeight: 500 }}
                  >
                    Usar &quot;{clientSearch.trim()}&quot; como nome do cliente
                  </button>
                </li>
              </ul>
            )}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 150px' }}>
          <label htmlFor="manual-valor" style={labelStyle}>Valor (R$)</label>
          {/* Plain decimal input: the old cash-register mask turned "150" into R$ 1,50. */}
          <input
            id="manual-valor"
            type="text"
            inputMode="decimal"
            value={valor}
            onChange={(e) => setValor(e.target.value.replace(/[^\d.,]/g, ''))}
            placeholder="Ex.: 150,00"
            style={fieldStyle}
          />
          {valor && <small style={{ color: '#555' }}>{formatCurrency(parsed)}</small>}
        </div>
        <div style={{ flex: '1 1 150px' }}>
          <label htmlFor="manual-data" style={labelStyle}>Data</label>
          <input id="manual-data" type="date" value={data} onChange={(e) => setData(e.target.value)} style={fieldStyle} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 180px' }}>
          <label htmlFor="manual-forma" style={labelStyle}>Forma de pagamento</label>
          <select id="manual-forma" value={formaPagamento} onChange={(e) => setFormaPagamento(e.target.value)} style={fieldStyle}>
            <option value="">Selecione a forma</option>
            {paymentMethodOptions().filter((o) => o.value !== 'voucher').map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        {allowParcelas && formaPagamento === 'credito' && (
          <div style={{ flex: '1 1 100px' }}>
            <label htmlFor="manual-parcelas" style={labelStyle}>Parcelas</label>
            <select id="manual-parcelas" value={parcelas} onChange={(e) => setParcelas(e.target.value)} style={fieldStyle}>
              {INSTALLMENT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        )}
      </div>

      {isIndenizacao && (
        <div>
          <label htmlFor="manual-obs" style={labelStyle}>Observações</label>
          <textarea id="manual-obs" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Descreva o motivo da indenização" rows={3} style={{ ...fieldStyle, resize: 'vertical' }} />
        </div>
      )}
    </div>
  );
};

const Financeiro = () => {
  const { user, isLoading } = useAuth();
  const [tab, setTab] = useState('today');
  const [date, setDate] = useState(todaySaoPaulo());
  const [monthYear, setMonthYear] = useState(() => todaySaoPaulo().slice(0, 7));
  // The method filter lives in the URL (?forma=pix) so a reload, or coming back
  // from an OS opened from this list, keeps the shop on the filter it chose.
  const [searchParams, setSearchParams] = useSearchParams();
  const methodFilter = methodFromParam(searchParams.get('forma'));
  const setMethodFilter = useCallback((key) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (key) next.set('forma', key);
      else next.delete('forma');
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const [filterUnsupported, setFilterUnsupported] = useState(false);
  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const requestId = useRef(0);

  const isAdministrator = user?.person?.person_type?.type === 'ADMINISTRADOR';
  // Off until the server proves it has the ledger release (see normalizeFinanceSummary).
  const ledgerV2 = Boolean(summary?.ledgerV2);

  const fetchSummary = useCallback(async () => {
    if (!isAdministrator) return;
    const id = ++requestId.current;
    setLoadingSummary(true);
    setLoadError(null);
    try {
      const params = tab === 'today' ? { start_date: date, end_date: date } : getMonthRange(monthYear);
      params.page = currentPage;
      params.page_size = pageSize;
      if (methodFilter) params.payment_method = methodFilter;

      const response = await getFinanceSummary(params);
      if (id !== requestId.current) return;
      const normalized = normalizeFinanceSummary(response);
      // A backend without the filter answers unfiltered totals; labelling them
      // "Filtrado por Pix" would be a lie, so drop the filter and say why.
      if (methodFilter && !normalized.applied_method) {
        setFilterUnsupported(true);
        setMethodFilter('');
      }
      setTotalPages(response.total_pages || 1);
      setPageSize(response.page_size || pageSize);
      setSummary(normalized);
    } catch (err) {
      if (id !== requestId.current) return;
      console.error('Erro ao buscar resumo financeiro:', err);
      // Keep the previous numbers on screen; zeros would read as a real empty day.
      setLoadError('Não foi possível carregar o financeiro.');
    } finally {
      if (id === requestId.current) setLoadingSummary(false);
    }
  }, [date, monthYear, tab, isAdministrator, currentPage, pageSize, methodFilter, setMethodFilter]);

  useEffect(() => {
    if (isAdministrator) fetchSummary();
  }, [fetchSummary, isAdministrator]);

  const cards = useMemo(() => methodCards(summary?.totals_by_method), [summary]);
  const transactions = summary?.transactions ?? [];

  // Any change of period or filter starts from page 1; page 3 of a new day is usually empty.
  const changeTab = (value) => { setTab(value); setCurrentPage(1); };
  const changeDate = (value) => { setDate(value); setCurrentPage(1); };
  const changeMonth = (value) => { setMonthYear(value); setCurrentPage(1); };
  const changeMethod = (key) => { setMethodFilter(key); setCurrentPage(1); };
  // Cards and the select drive the same filter: pressing the active card clears it.
  const toggleMethod = (key) => changeMethod(methodFilter === key ? '' : key);

  if (isLoading) {
    return (
      <>
        <Header nomeHeader="Financeiro" />
        <div className="financeiro-page"><div>Carregando...</div></div>
      </>
    );
  }

  if (!isAdministrator) {
    return (
      <>
        <Header nomeHeader="Financeiro" />
        <div className="financeiro-page">
          <div className="card blocked">
            <h3 style={{ marginTop: 0, marginBottom: '12px', color: '#b42318' }}>Acesso restrito</h3>
            <p style={{ margin: 0, color: '#4b5563', lineHeight: '1.6' }}>
              Apenas administradores podem ver as informações financeiras. Se você precisa deste acesso, fale com um administrador.
            </p>
          </div>
        </div>
      </>
    );
  }

  const hero = heroFigures(summary, methodFilter);
  const filterLabel = methodFilter ? paymentMethodLabel(methodFilter) : '';
  const filterAvailable = ledgerV2 && !filterUnsupported;

  const handleOpenManualPayment = () => {
    const formContainer = document.createElement('div');
    formContainer.style.cssText = 'text-align: left; padding: 4px 0;';
    const sink = { data: todaySaoPaulo() };
    let reactRoot = null;

    appSwal.fire({
      title: 'Lançar pagamento manual',
      html: formContainer,
      showCancelButton: true,
      confirmButtonText: 'Lançar pagamento',
      width: 'min(520px, calc(100vw - 16px))',
      didOpen: () => {
        reactRoot = createRoot(formContainer);
        reactRoot.render(<ManualPaymentForm sink={sink} allowParcelas={ledgerV2} />);
      },
      didClose: () => {
        if (reactRoot) {
          reactRoot.unmount();
          reactRoot = null;
        }
      },
      preConfirm: async () => {
        const { tipoPagamento, valor, formaPagamento, parcelas, selectedClient, observacoes } = sink;
        const data = sink.data || todaySaoPaulo();
        if (!tipoPagamento) return appSwal.showValidationMessage('Selecione o tipo de pagamento');
        if (!selectedClient) return appSwal.showValidationMessage('Selecione ou informe um cliente');
        const amount = toNumber(valor);
        if (!(amount > 0)) return appSwal.showValidationMessage('Informe um valor maior que zero');
        if (!formaPagamento) return appSwal.showValidationMessage('Selecione a forma de pagamento');
        if (!data) return appSwal.showValidationMessage('Informe a data');

        const valorFormatado = amount.toFixed(2);
        // The picked day plus the current wall-clock time (São Paulo, naive).
        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const dataHoraISO = `${data}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
        const entry = { amount: valorFormatado, forma_pagamento: formaPagamento, data: dataHoraISO };
        if (ledgerV2 && formaPagamento === 'credito') entry.parcelas = Number(parcelas) || 1;

        const clientPayload = selectedClient.isCustom ? { client_name: selectedClient.label } : { renter_id: selectedClient.value };
        let payload;
        if (tipoPagamento === 'indenizacao') {
          payload = { ...clientPayload, total_value: valorFormatado, indenizacao: entry, observations: observacoes?.trim() || null };
        } else if (tipoPagamento === 'estorno') {
          payload = { ...clientPayload, total_value: 0, estorno: entry, observations: observacoes?.trim() || null };
        } else {
          payload = { ...clientPayload, total_value: valorFormatado, [tipoPagamento]: entry };
          if (tipoPagamento === 'sinal') payload.restante = null;
          else payload.sinal = null;
        }

        try {
          await postVirtualPayment(payload);
          return true;
        } catch (error) {
          appSwal.showValidationMessage(apiErrorMessage(error, 'Não foi possível lançar o pagamento. Tente novamente.'));
          return false;
        }
      },
    }).then((result) => {
      if (result.isConfirmed) {
        appSwal.fire({ icon: 'success', title: 'Pagamento lançado', timer: 2000, showConfirmButton: false });
        fetchSummary();
      }
    });
  };

  const describeTx = (tx) => {
    const forma = paymentMethodLabel(tx.payment_method, tx.parcelas);
    const day = formatDateBR(entryDateParts(tx).date).slice(0, 5);
    return `${formatCurrency(Math.abs(tx.amount))} (${forma}, ${day})`;
  };

  const handleDeleteTransaction = async (tx) => {
    const targetingEntry = Boolean(tx.entry_id);
    const isVirtualRow = Boolean(tx.is_virtual);
    // Legacy rows without entry_id used to delete the WHOLE OS from here; that
    // path is gone. Only a virtual (avulso) launch can still be removed whole.
    if (!targetingEntry && !isVirtualRow) return;
    const who = tx.client_name || tx.renter_name || 'cliente sem nome';
    const confirmed = await confirmDestructive({
      title: targetingEntry ? 'Excluir este pagamento?' : 'Excluir o lançamento avulso?',
      text: targetingEntry
        ? `Excluir o pagamento de ${describeTx(tx)}${tx.order_id && !isVirtualRow ? ` da OS #${tx.order_id}` : ''}? Os outros pagamentos continuam.`
        : `Excluir o lançamento avulso de ${describeTx(tx)} de ${who}? Isso não pode ser desfeito.`,
      confirmText: targetingEntry ? 'Excluir pagamento' : 'Excluir lançamento',
    });
    if (!confirmed) return;

    try {
      if (targetingEntry) await serviceOrderService.deletePaymentEntry(tx.order_id, tx.entry_id);
      else await serviceOrderService.deleteVirtualServiceOrder(tx.order_id);
      appSwal.fire({ title: targetingEntry ? 'Pagamento excluído' : 'Lançamento excluído', icon: 'success', timer: 2000, showConfirmButton: false });
      fetchSummary();
    } catch (error) {
      let errorMessage = apiErrorMessage(error, 'Não foi possível excluir. Tente novamente.');
      if (error.response?.status === 404) errorMessage = 'Pagamento não encontrado (talvez já tenha sido excluído).';
      appSwal.fire({ title: 'Não foi possível excluir', text: errorMessage, icon: 'error', confirmButtonText: 'Entendi' });
    }
  };

  const handleEditTransaction = async (tx) => {
    if (!tx.entry_id) return;
    const current = normalizePaymentMethod(tx.payment_method) || '';
    const { date: currentDate, time: currentTime } = entryDateParts(tx);
    const options = paymentMethodOptions().filter((o) => o.value !== 'voucher');
    const knownCurrent = options.some((o) => o.value === current);
    const formaOptions = [
      ...(knownCurrent || !current ? [] : [`<option value="${escapeHtml(current)}" selected>${escapeHtml(paymentMethodLabel(current))} (antigo)</option>`]),
      ...options.map((o) => `<option value="${o.value}" ${o.value === current ? 'selected' : ''}>${o.label}</option>`),
    ].join('');
    const parcelasOptions = INSTALLMENT_OPTIONS
      .map((o) => `<option value="${o.value}" ${o.value === (Number(tx.parcelas) || 1) ? 'selected' : ''}>${o.label}</option>`)
      .join('');
    const style = 'width:100%; padding:8px; border:2px solid var(--color-border); border-radius:6px; margin-top:4px; min-height:44px; font-size:16px; background:#fff; color:#1f2937;';
    const amountText = Math.abs(tx.amount).toFixed(2).replace('.', ',');
    const buttonLabel = (value) => `Salvar pagamento de ${formatCurrency(toNumber(value))}`;

    const { value: patch } = await appSwal.fire({
      title: `Editar pagamento — OS #${tx.order_id}`,
      width: 'min(480px, calc(100vw - 16px))',
      html: `
        <div style="display:flex; flex-direction:column; gap:12px; text-align:left;">
          <label style="font-weight:bold; font-size:14px;">Valor (R$)
            <input id="swal-edit-amount" type="text" inputmode="decimal" value="${amountText}" style="${style}" />
          </label>
          <label style="font-weight:bold; font-size:14px;">Forma de pagamento
            <select id="swal-edit-forma" style="${style}">${formaOptions}</select>
          </label>
          ${ledgerV2 ? `<label id="swal-edit-parcelas-wrap" style="font-weight:bold; font-size:14px; ${current === 'credito' ? '' : 'display:none;'}">Parcelas
            <select id="swal-edit-parcelas" style="${style}">${parcelasOptions}</select>
          </label>` : ''}
          <div style="display:flex; gap:12px; flex-wrap:wrap;">
            <label style="font-weight:bold; font-size:14px; flex:1 1 160px;">Data
              <input id="swal-edit-data" type="date" value="${escapeHtml(currentDate)}" style="${style}" />
            </label>
            ${ledgerV2 ? `<label style="font-weight:bold; font-size:14px; flex:1 1 120px;">Hora
              <input id="swal-edit-hora" type="time" value="${escapeHtml(currentTime)}" style="${style}" />
            </label>` : ''}
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: buttonLabel(amountText),
      focusConfirm: false,
      didOpen: (popup) => {
        const amountInput = popup.querySelector('#swal-edit-amount');
        const forma = popup.querySelector('#swal-edit-forma');
        const wrap = popup.querySelector('#swal-edit-parcelas-wrap');
        amountInput.addEventListener('input', () => {
          appSwal.getConfirmButton().textContent = buttonLabel(amountInput.value);
        });
        forma.addEventListener('change', () => {
          if (wrap) wrap.style.display = forma.value === 'credito' ? '' : 'none';
        });
      },
      preConfirm: async () => {
        const popup = appSwal.getPopup();
        const form = {
          amount: popup.querySelector('#swal-edit-amount').value,
          forma: popup.querySelector('#swal-edit-forma').value,
          parcelas: popup.querySelector('#swal-edit-parcelas')?.value ?? '',
          date: popup.querySelector('#swal-edit-data').value,
          time: popup.querySelector('#swal-edit-hora')?.value ?? '',
        };
        if (!(toNumber(form.amount) > 0)) return appSwal.showValidationMessage('Informe um valor maior que zero');
        if (!form.date) return appSwal.showValidationMessage('Informe a data');
        if (ledgerV2) return buildPaymentEntryPatch(tx, form);
        if (form.date === currentDate) return buildPaymentEntryPatch(tx, form, { legacyLedger: true });
        // Old server: its `time` is cut from UTC text, so a new day is written
        // over the stored text itself to keep the original time and offset.
        try {
          const order = await serviceOrderService.getServiceOrderById(tx.order_id);
          const details = order?.ordem_servico?.pagamento?.payment_details;
          const stored = Array.isArray(details) ? details.find((e) => String(e?.id) === String(tx.entry_id)) : null;
          if (!stored) return appSwal.showValidationMessage('Não encontramos este pagamento na OS. Recarregue a página e tente de novo.');
          return buildPaymentEntryPatch(tx, form, { legacyLedger: true, rawData: stored.data });
        } catch (error) {
          return appSwal.showValidationMessage(apiErrorMessage(error, 'Não foi possível ler o pagamento para mudar a data. Tente de novo.'));
        }
      },
    });

    if (!patch) return;
    if (Object.keys(patch).length === 0) {
      appSwal.fire({ title: 'Nada mudou', text: 'O pagamento continua como estava.', icon: 'info', timer: 1800, showConfirmButton: false });
      return;
    }

    try {
      await serviceOrderService.updatePaymentEntry(tx.order_id, tx.entry_id, patch);
      appSwal.fire({ title: 'Pagamento atualizado', icon: 'success', timer: 1800, showConfirmButton: false });
      fetchSummary();
    } catch (error) {
      const msg = error.response?.status === 403
        ? 'Apenas administradores podem editar pagamentos.'
        : apiErrorMessage(error, 'Não foi possível atualizar o pagamento.');
      appSwal.fire({ title: 'Não foi possível salvar', text: msg, icon: 'error', confirmButtonText: 'Entendi' });
    }
  };

  const renderActions = (tx) => {
    const isVoucher = normalizePaymentMethod(tx.payment_method) === 'voucher' || tx.transaction_type === 'voucher';
    if (tx.entry_id) {
      return (
        <div className="tx-actions">
          {!isVoucher && (
            <button type="button" className="tx-action" onClick={() => handleEditTransaction(tx)} aria-label={`Editar pagamento de ${describeTx(tx)}`}>
              <i className="bi bi-pencil" aria-hidden="true"></i> Editar
            </button>
          )}
          <button type="button" className="tx-action tx-action--danger" onClick={() => handleDeleteTransaction(tx)} aria-label={`Excluir pagamento de ${describeTx(tx)}`}>
            <i className="bi bi-trash" aria-hidden="true"></i> Excluir
          </button>
        </div>
      );
    }
    if (tx.is_virtual) {
      return (
        <div className="tx-actions">
          <button type="button" className="tx-action tx-action--danger" onClick={() => handleDeleteTransaction(tx)} aria-label={`Excluir lançamento avulso de ${describeTx(tx)}`}>
            <i className="bi bi-trash" aria-hidden="true"></i> Excluir lançamento
          </button>
        </div>
      );
    }
    if (tx.order_id) {
      return <Link to={`/ordens/${tx.order_id}`} className="tx-legacy-link">Lançamento antigo — edite pela OS</Link>;
    }
    return '—';
  };

  return (
    <>
      <Header nomeHeader="Financeiro" />
      <div className="financeiro-page">
        <div className="financeiro-header">
          <div>
            <h4 className="financeiro-subtitle">Resumo consolidado das ordens de serviço</h4>
          </div>
          <div className="tabs" role="tablist" aria-label="Período">
            <button type="button" role="tab" aria-selected={tab === 'today'} className={tab === 'today' ? 'active' : ''} onClick={() => changeTab('today')}>Dia</button>
            <button type="button" role="tab" aria-selected={tab === 'monthly'} className={tab === 'monthly' ? 'active' : ''} onClick={() => changeTab('monthly')}>Mês</button>
          </div>
        </div>

        <div className="financeiro-controls enhanced d-flex justify-content-between gap-2">
          {tab === 'today' ? (
            <label>
              <span style={{ fontSize: '16px', fontWeight: 'bold' }}>Data</span>
              <InputDate
                selectedDate={parseLocalDate(date)}
                onDateChange={(newDate) => changeDate(newDate ? toLocalIsoDate(newDate) : '')}
                placeholderText="Selecione a data"
              />
            </label>
          ) : (
            <label>
              <span style={{ fontSize: '16px', fontWeight: 'bold' }}>Mês</span>
              <InputDate
                mode="month"
                selectedDate={monthYear ? parseLocalDate(`${monthYear}-01`) : null}
                onDateChange={(newMonth) => changeMonth(newMonth ? toLocalIsoDate(newMonth).slice(0, 7) : '')}
                placeholderText="Selecione o mês"
              />
            </label>
          )}
          <label htmlFor="financeiro-forma">
            <span style={{ fontSize: '16px', fontWeight: 'bold' }}>Forma de pagamento</span>
            <select
              id="financeiro-forma"
              value={methodFilter}
              onChange={(e) => changeMethod(e.target.value)}
              disabled={Boolean(summary) && !filterAvailable}
              title={summary && !filterAvailable ? 'Filtro por forma de pagamento indisponível no servidor' : undefined}
            >
              <option value="">Todas</option>
              {paymentMethodFilterOptions().map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
          <Button text="Lançar pagamento manual" onClick={handleOpenManualPayment} variant="primary" style={{ width: 'fit-content' }} />
        </div>

        {loadError && (
          <div className="financeiro-message error financeiro-error-banner" role="alert">
            <span>{loadError}{summary ? ' Os números abaixo são da última consulta que deu certo.' : ''}</span>
            <button type="button" className="financeiro-retry" onClick={fetchSummary} disabled={loadingSummary}>
              {loadingSummary ? 'Tentando…' : 'Tentar novamente'}
            </button>
          </div>
        )}
        {filterUnsupported && (
          <div className="financeiro-message financeiro-info" role="status">
            O filtro por forma de pagamento ainda não está disponível no servidor; mostrando todas as formas.
          </div>
        )}

        <div className="financeiro-hero">
          <div className="metric-grid">
            <div className="metric-card highlight">
              <span>Valor total{filterLabel ? ` — ${filterLabel}` : ''}</span>
              <strong>{summary ? formatCurrency(hero.amount) : '—'}</strong>
              <small>{filterLabel ? `Filtrado por ${filterLabel}` : 'Movimentação no período selecionado'}</small>
            </div>
            <div className="metric-card">
              <span>Transações</span>
              <strong>{summary?.total_transactions ?? '—'}</strong>
              <small>{filterLabel ? `Filtrado por ${filterLabel}` : 'Pagamentos no período'}</small>
            </div>
            <div className="metric-card">
              <span>Média por transação</span>
              <strong>{summary ? formatCurrency(hero.average) : '—'}</strong>
              <small>{hero.averageIncludesVoucher ? 'Valor movimentado (com voucher) ÷ transações' : 'Valor total ÷ transações'}</small>
            </div>
          </div>
        </div>

        <section className="financeiro-section">
          <div className="section-header">
            <div>
              <h3>Formas de pagamento</h3>
              <p>{filterAvailable
                ? 'Toque numa forma (ou escolha em "Forma de pagamento", acima) para ver só as transações dela. Os cartões sempre mostram o período inteiro.'
                : 'Total de cada forma no período selecionado.'}</p>
            </div>
            {methodFilter && (
              <button type="button" className="financeiro-clear-filter" onClick={() => toggleMethod(methodFilter)}>
                Limpar filtro
              </button>
            )}
          </div>
          {summary && cards.length === 0 && <p className="financeiro-empty-inline">Nenhum pagamento no período.</p>}
          <div className="method-grid">
            {cards.map((card) => {
              const pressed = methodFilter === card.key;
              const body = (
                <>
                  <span>{card.label}</span>
                  <strong>{formatCurrency(card.amount)}</strong>
                  <small>{card.percent.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% do total</small>
                </>
              );
              // Without server-side filtering a pressable card would promise a filter it cannot apply.
              if (!filterAvailable) {
                return (
                  <div key={card.key} className={`method-card ${methodAccentClass[card.key] || 'default'}`}>
                    {body}
                  </div>
                );
              }
              return (
                <button
                  type="button"
                  key={card.key}
                  className={`method-card ${methodAccentClass[card.key] || 'default'} ${pressed ? 'is-active' : ''}`}
                  aria-pressed={pressed}
                  onClick={() => toggleMethod(card.key)}
                >
                  {body}
                </button>
              );
            })}
          </div>
          {summary && summary.total_voucher > 0 && (
            filterAvailable ? (
              // Voucher has no card (it is not cash), so its box is the card-like toggle.
              <button
                type="button"
                className={`financeiro-voucher ${methodFilter === 'voucher' ? 'is-active' : ''}`}
                aria-pressed={methodFilter === 'voucher'}
                onClick={() => toggleMethod('voucher')}
              >
                <span>Voucher — não entra no caixa</span>
                <strong>{formatCurrency(summary.total_voucher)}</strong>
              </button>
            ) : (
              <div className="financeiro-voucher">
                <span>Voucher — não entra no caixa</span>
                <strong>{formatCurrency(summary.total_voucher)}</strong>
              </div>
            )
          )}
        </section>

        <section className="financeiro-section">
          <div className="section-header">
            <div>
              <h3>Transações{filterLabel ? ` — ${filterLabel}` : ''}</h3>
              <p>Pagamentos registrados no período</p>
            </div>
            <span className="section-pill">{summary?.total_transactions ?? transactions.length} registro(s)</span>
          </div>

          <div className="table-wrapper" aria-busy={loadingSummary}>
            {loadingSummary && !summary && (
              <div className="financeiro-loader"><span>Carregando…</span></div>
            )}

            {transactions.length ? (
              <>
                <table className={`transactions-table ${loadingSummary ? 'is-refreshing' : ''}`}>
                  <thead>
                    <tr>
                      <th>OS</th>
                      <th>Cliente</th>
                      <th>Tipo</th>
                      <th>Forma</th>
                      <th className="num">Valor</th>
                      <th>Data</th>
                      {ledgerV2 && <th>Hora</th>}
                      <th>Descrição</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx, index) => {
                      const isEstorno = tx.transaction_type === 'estorno';
                      const isVoucher = tx.transaction_type === 'voucher' || normalizePaymentMethod(tx.payment_method) === 'voucher';
                      return (
                        <tr key={transactionKey(tx, index)}>
                          <td data-label="OS">
                            {tx.order_id && !tx.is_virtual
                              ? <Link to={`/ordens/${tx.order_id}`}>#{tx.order_id}</Link>
                              : tx.is_virtual ? 'Avulso' : '—'}
                            {tx.order_cancelled && <span className="chip chip-cancelled">OS cancelada</span>}
                          </td>
                          <td data-label="Cliente">{capitalizeText(String(tx.client_name || tx.renter_name || tx.customer_name || '').toLowerCase()) || '—'}</td>
                          <td data-label="Tipo">
                            <span className={`chip ${tx.transaction_type || ''}`}>{formatTransactionType(tx.transaction_type)}</span>
                            {isVoucher && tx.transaction_type !== 'voucher' && <span className="chip voucher">Voucher</span>}
                          </td>
                          <td data-label="Forma">{tx.parcelas || !tx.payment_method_label ? paymentMethodLabel(tx.payment_method, tx.parcelas) : tx.payment_method_label}</td>
                          <td data-label="Valor" className="num" style={isEstorno ? { color: '#b91c1c', fontWeight: 'bold' } : undefined}>
                            {isEstorno ? '− ' : ''}{formatCurrency(Math.abs(tx.amount))}
                          </td>
                          <td data-label="Data">{formatDateBR(entryDateParts(tx).date)}</td>
                          {/* The old server's time is UTC text (20:10 shows as 23:10): hidden until the ledger release. */}
                          {ledgerV2 && <td data-label="Hora">{formatTimeBR(tx.time)}</td>}
                          <td data-label="Descrição">{tx.description || '—'}</td>
                          <td data-label="Ações">{renderActions(tx)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {totalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
                    <Pagination
                      count={totalPages}
                      page={currentPage}
                      onChange={(_e, value) => setCurrentPage(value)}
                      color="primary"
                      showFirstButton
                      showLastButton
                      disabled={loadingSummary}
                    />
                  </div>
                )}
              </>
            ) : summary ? (
              <div className="financeiro-empty">
                <p>Nenhuma transação encontrada para o período{filterLabel ? ` em ${filterLabel}` : ''}.</p>
                {methodFilter && <button type="button" onClick={() => toggleMethod(methodFilter)}>Limpar filtro</button>}
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </>
  );
};

export default Financeiro;
