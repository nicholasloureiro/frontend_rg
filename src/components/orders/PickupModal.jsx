import React, { useState } from "react";
import PropTypes from "prop-types";
import Modal from "../Modal";
import Button from "../Button";
import CustomSelect from "../CustomSelect";
import { toastSuccess } from "../../utils/swal";
import { serviceOrderService } from "../../services/serviceOrderService";
import { formatCurrency } from "../../utils/format";
import { toNumber } from "../../utils/money";
import { apiErrorMessage } from "../../utils/apiError";
import { paymentMethodLabel, paymentMethodOptions } from "../../utils/paymentMethods";
import { initialPickupForms, pickupSummary, validatePickup } from "../../utils/pickupPayment";

const METHOD_OPTIONS = [{ value: "", label: "Selecione" }, ...paymentMethodOptions()];

// Opens with the remaining amount already filled, keeps the arithmetic on
// screen and only closes once the API accepted the pickup; on any error the
// typed payments stay and the message sits next to the field to fix.
const PickupModal = ({ order, onClose, onDone }) => {
  const remaining = toNumber(order.remaining_payment);
  const owes = remaining > 0;
  const [forms, setForms] = useState(() => initialPickupForms(remaining));
  const [errors, setErrors] = useState({ rows: [] });
  const [apiError, setApiError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const summary = pickupSummary(forms, remaining);

  const updateForm = (index, field, value) => {
    setForms((current) => current.map((f, i) => (i === index ? { ...f, [field]: value } : f)));
    setErrors((current) => ({
      ...current,
      total: undefined,
      rows: current.rows.map((r, i) => (i === index ? { ...r, [field]: undefined } : r)),
    }));
  };

  const toggleSecondForm = () => {
    setForms((current) =>
      current.length === 1
        ? // The second method starts with whatever is still missing.
          [...current, initialPickupForms(summary.missing)[0]]
        : [current[0]]
    );
    setErrors({ rows: [] });
  };

  const handleSubmit = async () => {
    if (isProcessing) return;
    let paymentData = null;
    if (owes) {
      const result = validatePickup(forms, remaining);
      if (!result.ok) {
        setErrors(result.errors);
        return;
      }
      paymentData = {
        receiveRemainingPayment: true,
        paymentForms: result.payments,
        remainingAmount: order.remaining_payment,
      };
    }

    setIsProcessing(true);
    setApiError("");
    try {
      await serviceOrderService.pickUpServiceOrder(order.id, paymentData);
      onClose();
      toastSuccess(
        paymentData
          ? `OS #${order.id} retirada · ${formatCurrency(summary.informed)} recebido`
          : `OS #${order.id} marcada como retirada`
      );
      onDone();
    } catch (error) {
      console.error("Erro ao marcar como retirada:", error);
      setApiError(apiErrorMessage(error) || "Não foi possível registrar a retirada. Tente novamente.");
      setIsProcessing(false);
    }
  };

  const confirmLabel = isProcessing
    ? "Registrando..."
    : owes
    ? `Confirmar retirada e receber ${formatCurrency(remaining)}`
    : "Confirmar retirada";

  return (
    <Modal
      show
      onClose={isProcessing ? undefined : onClose}
      onCloseX={isProcessing ? undefined : onClose}
      title={`Retirada da OS #${order.id}`}
      bodyContent={
        // Not a <form>: Enter inside a select's search box would submit it.
        <div className="pickup-form">
          {owes ? (
            <>
              <div className="pickup-summary" aria-live="polite">
                <span>
                  Restante <strong>{formatCurrency(summary.remaining)}</strong>
                </span>
                <span>
                  Informado <strong>{formatCurrency(summary.informed)}</strong>
                </span>
                {summary.missing > 0 && (
                  <span className="pickup-summary-missing">
                    Falta <strong>{formatCurrency(summary.missing)}</strong>
                  </span>
                )}
                {summary.over > 0 && (
                  <span className="pickup-summary-missing">
                    Passou <strong>{formatCurrency(summary.over)}</strong>
                  </span>
                )}
              </div>

              {forms.map((form, index) => {
                const rowError = errors.rows[index] || {};
                const amountId = `pickup-amount-${index}`;
                const amountErrorId = `${amountId}-erro`;
                const methodErrorId = `pickup-method-${index}-erro`;
                return (
                  <fieldset key={index} className="pickup-row">
                    <legend>{forms.length > 1 ? `Pagamento ${index + 1}` : "Pagamento"}</legend>
                    <div className="pickup-row-fields">
                      <div className="pickup-field">
                        <label htmlFor={amountId}>Valor (R$)</label>
                        <input
                          id={amountId}
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0,00"
                          value={form.amount}
                          onChange={(e) => updateForm(index, "amount", e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSubmit();
                            }
                          }}
                          className={`form-control ${rowError.amount ? "is-invalid" : ""}`}
                          aria-invalid={Boolean(rowError.amount)}
                          aria-describedby={rowError.amount ? amountErrorId : undefined}
                        />
                        {rowError.amount && (
                          <small id={amountErrorId} className="field-error">
                            {rowError.amount}
                          </small>
                        )}
                      </div>
                      <div className="pickup-field">
                        <label>Forma de pagamento</label>
                        <CustomSelect
                          value={form.forma_pagamento}
                          onChange={(value) => updateForm(index, "forma_pagamento", value)}
                          options={METHOD_OPTIONS}
                          placeholder="Forma de pagamento"
                          error={rowError.forma_pagamento}
                        />
                        {rowError.forma_pagamento && (
                          <small id={methodErrorId} className="field-error">
                            {rowError.forma_pagamento}
                          </small>
                        )}
                      </div>
                    </div>
                  </fieldset>
                );
              })}

              <button type="button" className="pickup-toggle-second" onClick={toggleSecondForm}>
                {forms.length === 1 ? "+ Pagar com 2 formas" : "Remover a 2ª forma"}
              </button>

              {errors.total && (
                <p className="field-error pickup-total-error" role="alert">
                  {errors.total}
                </p>
              )}
            </>
          ) : (
            <p className="pickup-paid">Nada a receber: a OS já está paga.</p>
          )}

          {apiError && (
            <p className="field-error pickup-api-error" role="alert">
              {apiError}
            </p>
          )}

          {owes && forms.some((f) => f.forma_pagamento) && (
            <p className="pickup-note">
              {forms
                .filter((f) => f.forma_pagamento && toNumber(f.amount) > 0)
                .map((f) => `${formatCurrency(toNumber(f.amount))} em ${paymentMethodLabel(f.forma_pagamento)}`)
                .join(" + ")}
            </p>
          )}

          <div className="form-actions">
            <Button variant="light" text="Voltar" onClick={onClose} disabled={isProcessing} />
            <Button variant="primary" text={confirmLabel} onClick={handleSubmit} disabled={isProcessing} aria-busy={isProcessing} />
          </div>
        </div>
      }
    />
  );
};

PickupModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default PickupModal;
