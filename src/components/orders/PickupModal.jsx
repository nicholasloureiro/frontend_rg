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
import { initialPaymentRows, toApiPayments, validatePaymentRows } from "../../utils/paymentRows";

// Opens with the remaining amount already filled, keeps the arithmetic on
// screen (PaymentRows: restante, informado, falta) and only closes once the
// API accepted the pickup; on any error the typed payments stay.
const PickupModal = ({ order, onClose, onDone }) => {
  // Starts from the list row; replaced by the server's figure when the list was stale.
  const [remainingRaw, setRemainingRaw] = useState(order.remaining_payment);
  const remaining = toNumber(remainingRaw);
  const owes = remaining > 0;
  const [rows, setRows] = useState(() => initialPaymentRows(remaining));
  const [tried, setTried] = useState(false);
  const [apiError, setApiError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async () => {
    if (isProcessing) return;
    let paymentData = null;
    if (owes) {
      setTried(true);
      if (!validatePaymentRows(rows, { mustEqual: remaining }).valid) return;
      paymentData = {
        receiveRemainingPayment: true,
        paymentForms: toApiPayments(rows),
        remainingAmount: remainingRaw,
      };
    }

    setIsProcessing(true);
    setApiError("");
    try {
      await serviceOrderService.pickUpServiceOrder(order.id, paymentData);
      onClose();
      toastSuccess(
        paymentData
          ? `OS #${order.id} retirada · ${formatCurrency(remaining)} recebido`
          : `OS #${order.id} marcada como retirada`
      );
      onDone();
    } catch (error) {
      console.error("Erro ao marcar como retirada:", error);
      setApiError(apiErrorMessage(error) || "Não foi possível registrar a retirada. Tente novamente.");
      // The server computes the remaining from the ledger: a payment made after the list
      // loaded makes it refuse the old figure and send the current one. Collect that.
      const fresh = error?.response?.data?.restante_atual;
      if (typeof fresh === "number" && Number.isFinite(fresh)) {
        setRemainingRaw(fresh);
        setRows(initialPaymentRows(fresh));
        setTried(false);
      }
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
        // Not a <form>: Enter inside the voucher search would submit it.
        <div className="pickup-form">
          {owes ? (
            <PaymentRows
              rows={rows}
              onChange={setRows}
              restante={remaining}
              clientId={order.client?.id ?? null}
              clientName={capitalizeText(order.client?.name || "")}
              showErrors={tried}
            />
          ) : (
            <p className="pickup-paid">Nada a receber: a OS já está paga.</p>
          )}

          {apiError && (
            <p className="field-error pickup-api-error" role="alert">
              {apiError}
            </p>
          )}

          <div className="form-actions">
            <Button variant="light" text="Voltar" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={confirmLabel}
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

PickupModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default PickupModal;
