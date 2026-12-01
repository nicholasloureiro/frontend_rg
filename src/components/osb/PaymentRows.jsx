import { useId, useState } from "react";
import MoneyInput from "./MoneyInput";
import VoucherPicker from "./VoucherPicker";
import {
  applyVoucherToRow,
  emptyPaymentRow,
  isOverVoucherBalance,
  paymentSummary,
  validatePaymentRows,
  voucherUsage,
} from "../../utils/paymentRows";
import { INSTALLMENT_OPTIONS, needsInstallments, paymentMethodOptions } from "../../utils/paymentMethods";
import { formatCurrency } from "../../utils/format";
import { toNumber } from "../../utils/money";
import { moneyField } from "../../utils/moneyField";
import "./osb.css";

// Controlled editor for one or more payment lines. The parent owns `rows`
// and turns them into the API shape with toApiPayments at submit time.
// `showErrors` lets the parent reveal "pick a method" errors only after a
// submit attempt; money totals are always visible (K33).
export default function PaymentRows({
  rows,
  onChange,
  restante = null,
  clientId = null,
  clientName = "",
  allowVoucher = true,
  showErrors = false,
}) {
  const baseId = useId();
  const [pickerFor, setPickerFor] = useState(null);
  const methods = paymentMethodOptions().filter((m) => allowVoucher || m.value !== "voucher");
  const mustEqual = restante === null ? undefined : restante;
  const { rowErrors, totalError } = validatePaymentRows(rows, { mustEqual });
  const usage = voucherUsage(rows);
  const summary = restante === null ? null : paymentSummary(rows, restante);

  const update = (index, patch) => onChange(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const remove = (index) => onChange(rows.filter((_, i) => i !== index));

  const changeForma = (index, forma) => {
    const patch = { forma };
    if (forma !== "voucher") Object.assign(patch, { voucher_id: null, voucher: null });
    if (!needsInstallments(forma)) patch.parcelas = 1;
    update(index, patch);
    // Choosing "Voucher" goes straight to the client's vouchers: there is
    // nothing else to do on that row before one is picked.
    if (forma === "voucher" && clientId) setPickerFor(index);
  };

  return (
    <div className="osb-payrows">
      {rows.map((row, index) => {
        const id = `${baseId}-${index}`;
        const all = rowErrors[index] || {};
        // Going over a voucher's balance is a money error: shown while typing.
        const overBalance = isOverVoucherBalance(row, usage);
        const errors = showErrors ? all : { valor: overBalance ? all.valor : undefined };
        const n = index + 1;
        return (
          <div className="osb-payrow" key={index} role="group" aria-label={`Pagamento ${n}`}>
            <div className="osb-field osb-payrow__valor">
              <label htmlFor={`${id}-valor`}>Valor</label>
              <MoneyInput
                id={`${id}-valor`}
                value={row.valor}
                onChange={(valor) => update(index, { valor })}
                invalid={Boolean(errors.valor)}
                placeholder="0,00"
              />
              {errors.valor && <p className="osb-error">{errors.valor}</p>}
            </div>
            <div className="osb-field">
              <label htmlFor={`${id}-forma`}>Forma</label>
              <select
                id={`${id}-forma`}
                className={`osb-input${errors.forma ? " is-invalid" : ""}`}
                value={row.forma}
                onChange={(e) => changeForma(index, e.target.value)}
              >
                <option value="">Escolha</option>
                {methods.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              {errors.forma && <p className="osb-error">{errors.forma}</p>}
            </div>
            {needsInstallments(row.forma) && (
              <div className="osb-field osb-payrow__parcelas">
                <label htmlFor={`${id}-parcelas`}>Parcelas</label>
                <select
                  id={`${id}-parcelas`}
                  className="osb-input"
                  value={row.parcelas}
                  onChange={(e) => update(index, { parcelas: Number(e.target.value) })}
                >
                  {INSTALLMENT_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {row.forma === "voucher" && (
              <div className="osb-field">
                <span className="osb-label">Voucher</span>
                {clientId ? (
                  <button
                    type="button"
                    className="osb-btn osb-btn--secondary"
                    onClick={() => setPickerFor(index)}
                  >
                    {row.voucher ? `${row.voucher.code} · saldo ${formatCurrency(row.voucher.balance)}` : "Escolher voucher"}
                  </button>
                ) : (
                  <p className="osb-muted">Salve o cliente antes de usar voucher.</p>
                )}
                {errors.voucher && <p className="osb-error">{errors.voucher}</p>}
              </div>
            )}
            {rows.length > 1 && (
              <button
                type="button"
                className="osb-icon-btn osb-payrow__remove"
                aria-label={`Remover pagamento ${n}`}
                onClick={() => remove(index)}
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
        );
      })}

      <button
        type="button"
        className="osb-link osb-payrows__add"
        onClick={() => {
          const falta = summary ? summary.falta : 0;
          onChange([...rows, { ...emptyPaymentRow(), valor: falta > 0 ? moneyField(falta) : "" }]);
        }}
      >
        + Adicionar outra forma de pagamento
      </button>

      {summary && (
        <p className="osb-paysum" aria-live="polite">
          <span>Restante {formatCurrency(summary.restante)}</span>
          <span aria-hidden="true"> · </span>
          <span>Informado {formatCurrency(summary.informado)}</span>
          <span aria-hidden="true"> · </span>
          {summary.excesso > 0 ? (
            <strong className="osb-warn">Passou {formatCurrency(summary.excesso)}</strong>
          ) : summary.falta > 0 ? (
            <strong className="osb-warn">Falta {formatCurrency(summary.falta)}</strong>
          ) : (
            <strong className="osb-ok">Conta fechada</strong>
          )}
        </p>
      )}
      {showErrors && totalError && <p className="osb-error">{totalError}</p>}

      {pickerFor !== null && (
        <VoucherPicker
          clientId={clientId}
          clientName={clientName}
          onClose={() => setPickerFor(null)}
          onPick={(voucher) => {
            // What this row may still cover: the gap plus whatever it already holds.
            const falta = summary ? summary.falta + toNumber(rows[pickerFor].valor) : 0;
            onChange(rows.map((r, i) => (i === pickerFor ? applyVoucherToRow(r, voucher, falta) : r)));
            setPickerFor(null);
          }}
        />
      )}
    </div>
  );
}
