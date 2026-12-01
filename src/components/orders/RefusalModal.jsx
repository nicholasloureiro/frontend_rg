import React, { useState } from "react";
import PropTypes from "prop-types";
import Modal from "../Modal";
import Button from "../Button";
import RefusalReasonSelect from "../osb/RefusalReasonSelect";
import { toastSuccess } from "../../utils/swal";
import { apiErrorMessage } from "../../utils/apiError";
import { serviceOrderService } from "../../services/serviceOrderService";

// Refusal = the client did not close (no money paid). Paid orders never get
// here: the list routes them to the clause-3 cancel dialog instead.
// The dialog only closes once the API accepted, so a failure keeps the
// reason and the text the attendant typed.
const RefusalModal = ({ order, onClose, onDone }) => {
  const [reasonId, setReasonId] = useState("");
  const [justification, setJustification] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    if (!reasonId) {
      setReasonError("Escolha o motivo da recusa.");
      return;
    }
    setSubmitting(true);
    setApiError("");
    try {
      await serviceOrderService.refuseServiceOrder(order.id, justification.trim() || null, Number(reasonId));
      onClose();
      toastSuccess(`OS #${order.id} recusada`);
      onDone();
    } catch (error) {
      console.error("Erro ao recusar ordem:", error);
      setApiError(apiErrorMessage(error) || "Não foi possível recusar a OS. Tente novamente.");
      setSubmitting(false);
    }
  };

  const dismiss = submitting ? undefined : onClose;

  return (
    <Modal
      show
      onClose={dismiss}
      onCloseX={dismiss}
      title={`Recusar atendimento — OS #${order.id}`}
      bodyContent={
        <div>
          <p style={{ marginBottom: 16, color: "var(--color-text-secondary)" }}>
            O cliente não fechou: a OS vai para Recusadas.
          </p>

          <div className="form-group mb-3">
            <RefusalReasonSelect
              value={reasonId}
              onChange={(id) => {
                setReasonId(id);
                setReasonError("");
              }}
              error={reasonError}
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="refusal-justification" className="form-label">
              Observação (opcional)
            </label>
            <textarea
              id="refusal-justification"
              className="form-textarea"
              placeholder="Ex.: achou caro, vai pensar"
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              rows={3}
              style={{ backgroundColor: "var(--background-inputs)" }}
            />
          </div>

          {apiError && (
            <p className="field-error" role="alert" style={{ marginTop: 12 }}>
              {apiError}
            </p>
          )}

          <div className="form-actions">
            <Button variant="light" text="Voltar" onClick={onClose} disabled={submitting} />
            <Button
              variant="danger"
              text={submitting ? "Recusando..." : "Recusar atendimento"}
              onClick={handleSubmit}
              disabled={submitting}
              aria-busy={submitting}
            />
          </div>
        </div>
      }
    />
  );
};

RefusalModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default RefusalModal;
