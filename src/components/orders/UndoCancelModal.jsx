import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import Modal from "../Modal";
import Button from "../Button";
import { toastSuccess } from "../../utils/swal";
import { apiErrorMessage } from "../../utils/apiError";
import { serviceOrderService } from "../../services/serviceOrderService";
import { UNDO_TARGETS, undoConsequences, usedCancellationVoucher } from "../../utils/undoCancellation";

// A mis-click on "Cancelar OS" had no way back in the app although the
// backend supports it. The list row does not carry the vouchers, so the
// detail is read to say exactly what the undo voids before the click.
const GENERIC =
  "Ao desfazer, o voucher gerado no cancelamento é anulado (se ainda não foi usado) e o valor total volta ao valor de venda.";

const UndoCancelModal = ({ order, onClose, onDone }) => {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState("");
  const [targetError, setTargetError] = useState("");
  const [serverError, setServerError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    let alive = true;
    serviceOrderService
      .getServiceOrderById(order.id)
      .then((data) => alive && setDetail(data))
      .catch((err) => console.error("Erro ao carregar a OS cancelada:", err))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [order.id]);

  const used = usedCancellationVoucher(detail);
  const consequences = detail ? undoConsequences(detail) : [];
  const blockedMessage = used
    ? `O voucher ${used.code} já foi usado ${
        used.orders.length ? `na OS ${used.orders.map((id) => `#${id}`).join(", ")}` : "em outra OS"
      }. Desfaça esse pagamento com voucher antes de desfazer o cancelamento.`
    : "";

  const handleSubmit = async () => {
    if (!target) {
      setTargetError("Escolha a fase para onde a OS volta.");
      return;
    }
    setIsProcessing(true);
    setServerError("");
    try {
      await serviceOrderService.changePhase(order.id, target);
      onClose();
      toastSuccess(`Cancelamento da OS #${order.id} desfeito`);
      onDone();
    } catch (error) {
      setServerError(apiErrorMessage(error, "Não foi possível desfazer o cancelamento. Tente novamente."));
    } finally {
      setIsProcessing(false);
    }
  };

  const alertMessage = serverError || blockedMessage;

  return (
    <Modal
      show
      onCloseX={onClose}
      title={`Desfazer cancelamento - OS #${order.id}`}
      bodyContent={
        <div>
          {loading ? (
            <p role="status">Carregando dados do cancelamento…</p>
          ) : consequences.length ? (
            <>
              <p style={{ marginBottom: 8 }}>Ao desfazer o cancelamento:</p>
              <ul style={{ paddingLeft: "1.2em", marginBottom: 16 }}>
                {consequences.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          ) : (
            <p style={{ marginBottom: 16 }}>{GENERIC}</p>
          )}
          {alertMessage && (
            <p role="alert" className="text-danger" style={{ marginBottom: 16 }}>
              {alertMessage}
            </p>
          )}
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label htmlFor="undo-target-phase">Voltar para a fase</label>
            <select
              id="undo-target-phase"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setTargetError("");
              }}
              className="form-control"
              aria-invalid={!!targetError}
              aria-describedby={targetError ? "undo-target-error" : undefined}
            >
              <option value="">Selecione a fase</option>
              {UNDO_TARGETS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            {targetError && (
              <small id="undo-target-error" className="text-danger">
                {targetError}
              </small>
            )}
          </div>
          <div className="form-actions">
            <Button variant="light" text="Manter cancelada" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={isProcessing ? "Desfazendo..." : "Desfazer cancelamento"}
              onClick={handleSubmit}
              disabled={isProcessing || loading || !!used}
            />
          </div>
        </div>
      }
    />
  );
};

UndoCancelModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default UndoCancelModal;
