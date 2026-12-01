import { useCallback, useEffect, useId, useMemo, useState } from "react";
import OsbDialog from "./OsbDialog";
import MoneyInput from "./MoneyInput";
import { cancelOrder, getCancelPreview, getOrderContract, getReasons } from "../../services/osExtrasService";
import {
  buildCancelPayload,
  cancelConfirmLabel,
  cancellationDefaults,
  cancellationRule,
  multaRetida,
  pickupDaysText,
  suggestedVoucher,
  validateCancellation,
} from "../../utils/cancellation";
import { formatCurrency } from "../../utils/format";
import { formatDateBR } from "../../utils/dateTime";
import { toNumber } from "../../utils/money";
import { moneyField } from "../../utils/moneyField";
import { apiErrorMessage } from "../../utils/apiError";
import { paymentMethodOptions } from "../../utils/paymentMethods";

// An estorno gives cash back; a voucher is not a way to return money.
const ESTORNO_METHODS = paymentMethodOptions().filter((o) => o.value !== "voucher");

function CancelOrderBody({ orderId, clientName, fallbackPaid, isAdmin, onClose, onCancelled }) {
  const formId = useId();
  const [preview, setPreview] = useState({ status: "loading", data: null });
  const [contract, setContract] = useState(null);
  const [reasons, setReasons] = useState({ status: "loading", items: [] });
  const [form, setForm] = useState(null);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  useEffect(() => {
    let alive = true;
    getCancelPreview(orderId)
      .then((data) => alive && setPreview({ status: data ? "ok" : "missing", data }))
      .catch(() => alive && setPreview({ status: "missing", data: null }));
    return () => {
      alive = false;
    };
  }, [orderId]);

  // Optional: without it the rule line falls back to the preview's numbers.
  useEffect(() => {
    let alive = true;
    getOrderContract(orderId)
      .then((data) => alive && setContract(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [orderId]);

  const loadReasons = useCallback(() => {
    setReasons({ status: "loading", items: [] });
    getReasons("CANCELAMENTO")
      .then((items) => setReasons({ status: "ok", items }))
      .catch(() => setReasons({ status: "error", items: [] }));
  }, []);

  useEffect(() => {
    loadReasons();
  }, [loadReasons]);

  const defaults = useMemo(
    () => (preview.status === "loading" ? null : cancellationDefaults(preview.data, { valorPago: fallbackPaid })),
    [preview, fallbackPaid]
  );

  useEffect(() => {
    if (!defaults || form) return;
    setForm({
      reasonId: "",
      justification: "",
      estornoRaw: "",
      estornoMethod: "",
      // Until the admin types a voucher it follows the clause-3 credit for the
      // current estorno (see suggestedVoucher); after that the typed value wins.
      voucherRaw: "",
      voucherEdited: false,
      generateVoucher: defaults.generateVoucher,
    });
  }, [defaults, form]);

  // Also wait for the reasons: a still-disabled reason select made the
  // dialog's first-field focus land on Justificativa.
  if (!defaults || !form || reasons.status === "loading") {
    return (
      // Distinct keys: the form must mount a new dialog so focus reaches the first field.
      <OsbDialog key="loading" title={`Cancelar OS #${orderId}`} onClose={onClose}>
        <p className="osb-muted" role="status">
          Calculando multa e crédito do contrato…
        </p>
      </OsbDialog>
    );
  }

  const rule = cancellationRule({ preview: preview.data, contract });
  const estorno = toNumber(form.estornoRaw);
  const suggested = suggestedVoucher(defaults, estorno);
  const voucherEdited = isAdmin && form.voucherEdited;
  const voucherValue = voucherEdited ? form.voucherRaw : moneyField(suggested);
  const state = {
    valorPago: defaults.valorPago,
    reasonId: form.reasonId === "" ? "" : Number(form.reasonId),
    justification: form.justification,
    estorno,
    estornoMethod: form.estornoMethod,
    voucher: toNumber(voucherValue),
    suggestedVoucher: suggested,
    // Attendants cannot drop the credit; the checkbox is locked for them.
    generateVoucher: isAdmin ? form.generateVoucher : true,
  };
  const { valid, errors } = validateCancellation(state, { isAdmin });
  // Money errors show while typing (K33); "pick a reason" only after a try.
  const shown = {
    reason: attempted ? errors.reason : null,
    estorno: errors.estorno,
    estornoMethod: attempted ? errors.estornoMethod : null,
    voucher: errors.voucher,
  };
  const voucherCap = Math.max(0, defaults.valorPago - state.estorno);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (event) => {
    event.preventDefault();
    setAttempted(true);
    setSubmitError(null);
    if (!valid) return;
    const payload = buildCancelPayload(state);
    // Without a preview the attendant has no suggestion to send: the backend
    // then applies its own rule (voucher = paid − estorno).
    if (!isAdmin && !defaults.hasSuggestion) delete payload.voucher_amount;
    setSubmitting(true);
    try {
      const response = await cancelOrder(orderId, payload);
      onCancelled?.(response);
    } catch (error) {
      setSubmitError(apiErrorMessage(error, "Não foi possível cancelar a OS. Seus dados continuam aqui — tente de novo."));
    } finally {
      setSubmitting(false);
    }
  };

  const ids = {
    reason: `${formId}-reason`,
    just: `${formId}-just`,
    voucher: `${formId}-voucher`,
    estorno: `${formId}-estorno`,
    estornoMethod: `${formId}-estorno-forma`,
  };

  return (
    <OsbDialog
      key="form"
      title={`Cancelar OS #${orderId}${clientName ? ` · ${clientName}` : ""}`}
      onClose={onClose}
      busy={submitting}
      footer={
        <>
          <button type="button" className="osb-btn osb-btn--secondary" onClick={onClose} disabled={submitting}>
            Manter OS
          </button>
          <button type="submit" form={formId} className="osb-btn osb-btn--danger" disabled={submitting}>
            {submitting ? "Cancelando…" : cancelConfirmLabel(orderId, state)}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        {defaults.hasSuggestion && (
          <p className="osb-lead">
            {defaults.jaRetirada ? "O cliente já retirou a roupa." : pickupDaysText(defaults.diasAteRetirada)}
          </p>
        )}
        <dl className="osb-facts">
          <div>
            <dt>Valor pago</dt>
            <dd className="osb-num">{formatCurrency(defaults.valorPago)}</dd>
          </div>
          {defaults.hasSuggestion && (
            <>
              <div>
                <dt>
                  {defaults.jaRetirada
                    ? "Retido pela loja"
                    : `Multa sugerida${defaults.multaPercentual > 0 ? ` (${defaults.multaPercentual}%)` : ""}`}
                </dt>
                <dd className="osb-num">{formatCurrency(defaults.multaSugerida)}</dd>
              </div>
              <div>
                <dt>Crédito sugerido</dt>
                <dd className="osb-num">{formatCurrency(defaults.voucher)}</dd>
                {/* An expiry under a zero credit (picked-up order) reads like a promise. */}
                {defaults.voucherExpiraEm && defaults.voucher > 0 && (
                  <dd className="osb-muted">válido até {formatDateBR(defaults.voucherExpiraEm)}</dd>
                )}
              </div>
            </>
          )}
        </dl>
        <p className="osb-rule">{rule.text}</p>
        {rule.clause && (
          <details className="osb-rule">
            <summary>Ler a cláusula do contrato</summary>
            {rule.clause.titulo && <strong>{rule.clause.titulo}</strong>}
            <p style={{ whiteSpace: "pre-line", margin: "4px 0 0" }}>{rule.clause.texto}</p>
          </details>
        )}
        {!defaults.hasSuggestion && (
          <p className="osb-notice" role="status">
            {isAdmin
              ? "Não foi possível calcular a sugestão. Informe o valor do voucher."
              : "Não foi possível calcular a sugestão. Sem a multa, o voucher sai com todo o valor pago; para reter a multa, peça ao administrador."}
          </p>
        )}

        <div className="osb-field">
          <label htmlFor={ids.reason}>Motivo</label>
          {reasons.status === "error" ? (
            <p className="osb-error" role="alert">
              Não foi possível carregar os motivos.{" "}
              <button type="button" className="osb-link" onClick={loadReasons}>
                Tentar novamente
              </button>
            </p>
          ) : (
            <select
              id={ids.reason}
              className={`osb-input${shown.reason ? " is-invalid" : ""}`}
              value={form.reasonId}
              onChange={(e) => set({ reasonId: e.target.value })}
              aria-invalid={shown.reason ? true : undefined}
              aria-describedby={shown.reason ? `${ids.reason}-err` : undefined}
              disabled={reasons.status === "loading"}
            >
              <option value="">{reasons.status === "loading" ? "Carregando motivos…" : "Escolha o motivo"}</option>
              {reasons.items.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          {shown.reason && (
            <p id={`${ids.reason}-err`} className="osb-error">
              {shown.reason}
            </p>
          )}
        </div>

        <div className="osb-field">
          <label htmlFor={ids.just}>Justificativa (opcional)</label>
          <textarea
            id={ids.just}
            className="osb-input"
            rows={2}
            value={form.justification}
            onChange={(e) => set({ justification: e.target.value })}
          />
        </div>

        <fieldset className="osb-group">
          <legend>Estorno em dinheiro</legend>
          {!isAdmin && (
            <p className="osb-muted" id={`${ids.estorno}-help`}>
              Só o administrador pode lançar estorno.
            </p>
          )}
          <div className="osb-row">
            <div className="osb-field">
              <label htmlFor={ids.estorno}>Valor do estorno</label>
              <MoneyInput
                id={ids.estorno}
                value={form.estornoRaw}
                onChange={(v) => set({ estornoRaw: v })}
                disabled={!isAdmin}
                invalid={Boolean(shown.estorno)}
                describedBy={shown.estorno ? `${ids.estorno}-err` : !isAdmin ? `${ids.estorno}-help` : undefined}
                placeholder="0,00"
              />
            </div>
            <div className="osb-field">
              <label htmlFor={ids.estornoMethod}>Forma do estorno</label>
              <select
                id={ids.estornoMethod}
                className={`osb-input${shown.estornoMethod ? " is-invalid" : ""}`}
                value={form.estornoMethod}
                onChange={(e) => set({ estornoMethod: e.target.value })}
                disabled={!isAdmin || state.estorno <= 0}
              >
                <option value="">Escolha a forma</option>
                {ESTORNO_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {shown.estorno && (
            <p id={`${ids.estorno}-err`} className="osb-error">
              {shown.estorno}
            </p>
          )}
          {shown.estornoMethod && <p className="osb-error">{shown.estornoMethod}</p>}
        </fieldset>

        <fieldset className="osb-group">
          <legend>Crédito em voucher</legend>
          <label className="osb-check">
            <input
              type="checkbox"
              checked={state.generateVoucher}
              onChange={(e) => set({ generateVoucher: e.target.checked })}
              disabled={!isAdmin}
              aria-describedby={!isAdmin ? `${ids.voucher}-help` : undefined}
            />
            Gerar voucher
          </label>
          {state.generateVoucher && (
            <div className="osb-field">
              <label htmlFor={ids.voucher}>Valor do voucher</label>
              <MoneyInput
                id={ids.voucher}
                value={voucherValue}
                onChange={(v) => set({ voucherRaw: v, voucherEdited: true })}
                disabled={!isAdmin}
                invalid={Boolean(shown.voucher)}
                describedBy={`${ids.voucher}-help`}
              />
              <p id={`${ids.voucher}-help`} className={shown.voucher ? "osb-error" : "osb-muted"}>
                {shown.voucher ||
                  (isAdmin
                    ? `Entre R$ 0,00 e ${formatCurrency(voucherCap)}.`
                    : "Valor calculado pelo contrato da OS. Só o administrador pode alterar ou dispensar o voucher.")}
              </p>
              {voucherEdited && toNumber(voucherValue) !== suggested && (
                <button type="button" className="osb-link" onClick={() => set({ voucherEdited: false })}>
                  Usar o valor sugerido ({formatCurrency(suggested)})
                </button>
              )}
            </div>
          )}
          <p className="osb-total">
            Multa retida pela loja: <strong className="osb-num">{formatCurrency(multaRetida(state))}</strong>
          </p>
        </fieldset>

        {submitError && (
          <p className="osb-error osb-error--block" role="alert">
            {submitError}
          </p>
        )}
      </form>
    </OsbDialog>
  );
}

// Mounting the body only while open resets every field for the next OS.
export default function CancelOrderModal({ open, ...props }) {
  if (!open) return null;
  return <CancelOrderBody key={props.orderId} {...props} />;
}
