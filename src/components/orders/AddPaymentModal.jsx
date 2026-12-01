import React, { useState } from "react";
import PropTypes from "prop-types";
import Modal from "../Modal";
import Button from "../Button";
import PaymentRows from "../osb/PaymentRows";
import { toastSuccess } from "../../utils/swal";
import { serviceOrderService } from "../../services/serviceOrderService";
import { formatCurrency } from "../../utils/format";
import { toNumber } from "../../utils/money";
import { apiErrorMessage } from "../../utils/apiError";
import { capitalizeText } from "../../utils/capitalizeText";
import { emptyPaymentRow, toApiPayments, validatePaymentRows } from "../../utils/paymentRows";

// A partial payment: any amount, one or more methods, parcelas for crédito
// and the client's vouchers. Closes only after the API accepted it.
const AddPaymentModal = ({ order, onClose, onDone }) => {
  const remaining = toNumber(order.remaining_payment);
  const [rows, setRows] = useState(() => [emptyPaymentRow()]);
  const [tried, setTried] = useState(false);
  const [apiError, setApiError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const payments = toApiPayments(rows);
  const total = payments.reduce((sum, p) => sum + p.amount, 0);

  const handleSubmit = async () => {
    if (isProcessing) return;
    setTried(true);
    if (!validatePaymentRows(rows).valid) return;
    if (payments.length === 0) {
      setApiError("Informe o valor e a forma de pelo menos um pagamento.");
      return;
    }
    setIsProcessing(true);
    setApiError("");
    try {
      await serviceOrderService.addPayment(order.id, payments);
      onClose();
      toastSuccess(`${formatCurrency(total)} lançado na OS #${order.id}`);
      onDone();
    } catch (error) {
      console.error("Erro ao registrar pagamento:", error);
      setApiError(apiErrorMessage(error) || "Não foi possível lançar o pagamento. Tente novamente.");
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      show
      onClose={isProcessing ? undefined : onClose}
      onCloseX={isProcessing ? undefined : onClose}
      title={`Pagamento da OS #${order.id}`}
      bodyContent={
        <div className="pickup-form">
          <p className="pickup-note">
            Restante a receber: <strong>{formatCurrency(remaining)}</strong>
          </p>
          <PaymentRows
            rows={rows}
            onChange={(next) => {
              setRows(next);
              setApiError("");
            }}
            restante={null}
            target={remaining}
            clientId={order.client?.id ?? null}
            clientName={capitalizeText(order.client?.name || "")}
            showErrors={tried}
          />
          {apiError && (
            <p className="field-error pickup-api-error" role="alert">
              {apiError}
            </p>
          )}
          <div className="form-actions">
            <Button variant="light" text="Voltar" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={isProcessing ? "Lançando..." : total > 0 ? `Lançar pagamento de ${formatCurrency(total)}` : "Lançar pagamento"}
              onClick={handleSubmit}
              disabled={isProcessing}
              aria-busy={isProcessing}
            />
          </div>
        </div>
      }
    />
  );
};

AddPaymentModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default AddPaymentModal;
