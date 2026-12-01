import React, { useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import Modal from "../Modal";
import Button from "../Button";
import { toastSuccess } from "../../utils/swal";
import { serviceOrderService } from "../../services/serviceOrderService";
import { tabByKey } from "../../utils/orderPhase";
import UndoCancelModal from "./UndoCancelModal";

const FORWARD = ["PENDENTE", "EM_PRODUCAO", "AGUARDANDO_RETIRADA", "AGUARDANDO_DEVOLUCAO", "FINALIZADO"];

// An admin may only move an order back along the flow, never skip ahead.
const backwardPhases = (current) => {
  const idx = FORWARD.indexOf(current);
  if (idx <= 0) return [];
  return FORWARD.slice(0, idx).map((key) => ({ value: key, label: tabByKey(key)?.label || key }));
};

const ChangePhaseModal = ({ order, phase, onClose, onDone }) => {
  const [target, setTarget] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  // CANCELADA is not on the forward flow, so the list used to be empty;
  // leaving it is undoing the cancellation, which has its own consequences.
  if (phase === "CANCELADA") return <UndoCancelModal order={order} onClose={onClose} onDone={onDone} />;

  const handleSubmit = async () => {
    if (!target) {
      Swal.fire({ title: "Selecione uma fase", icon: "warning" });
      return;
    }
    setIsProcessing(true);
    try {
      await serviceOrderService.changePhase(order.id, target);
      onClose();
      toastSuccess(`Fase da OS #${order.id} alterada`);
      onDone();
    } catch (error) {
      Swal.fire({ title: "Erro", text: error.response?.data?.error || "Erro ao alterar fase.", icon: "error" });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      show
      onCloseX={onClose}
      title={`Alterar Fase - OS #${order.id}`}
      bodyContent={
        <div>
          <p style={{ fontSize: 14, marginBottom: 16 }}>
            Fase atual: <strong>{tabByKey(phase)?.label || phase}</strong>
          </p>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label htmlFor="target-phase">Nova fase</label>
            <select
              id="target-phase"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="form-control"
            >
              <option value="">Selecione a fase</option>
              {backwardPhases(phase).map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="form-actions">
            <Button variant="light" text="Cancelar" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={isProcessing ? "Processando..." : "Confirmar Alteração"}
              onClick={handleSubmit}
              disabled={isProcessing}
              style={{ background: "#9c27b0", border: "none" }}
            />
          </div>
        </div>
      }
    />
  );
};

ChangePhaseModal.propTypes = {
  order: PropTypes.object.isRequired,
  phase: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default ChangePhaseModal;
