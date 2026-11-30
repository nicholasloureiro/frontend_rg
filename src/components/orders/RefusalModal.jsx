import React, { useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import Modal from "../Modal";
import Button from "../Button";
import CustomSelect from "../CustomSelect";
import { serviceOrderService } from "../../services/serviceOrderService";

const RefusalModal = ({ order, reasons, onClose, onDone }) => {
  const [reasonId, setReasonId] = useState("");
  const [justification, setJustification] = useState("");

  const reasonOptions = (reasons || []).map((reason) => ({
    value: reason.id.toString(),
    label: reason.name,
  }));

  const handleSubmit = async () => {
    if (!reasonId) {
      Swal.fire({
        title: "Motivo obrigatório",
        text: "Por favor, selecione um motivo da recusa.",
        icon: "warning",
        confirmButtonColor: "#f44336",
      });
      return;
    }

    try {
      onClose();
      await serviceOrderService.refuseServiceOrder(
        order.id,
        justification.trim() || null,
        parseInt(reasonId)
      );
      await Swal.fire({
        title: "Ordem cancelada!",
        text: `A ordem de serviço #${order.id} foi cancelada com sucesso.`,
        icon: "success",
        confirmButtonColor: "#f44336",
      });
      onDone();
    } catch (error) {
      console.error("Erro ao cancelar ordem:", error);
      await Swal.fire({
        title: "Erro!",
        text: "Não foi possível cancelar a ordem. Tente novamente.",
        icon: "error",
        confirmButtonColor: "#f44336",
      });
    }
  };

  return (
    <Modal
      show
      onClose={onClose}
      onCloseX={onClose}
      title="Cancelar Ordem de Serviço"
      bodyContent={
        <div>
          <p style={{ marginBottom: "20px", color: "var(--color-text-secondary)" }}>
            Deseja cancelar a ordem de serviço #{order.id}?
          </p>

          <div className="form-group mb-3">
            <label htmlFor="refusal-reason" className="form-label">
              Motivo da recusa:
            </label>
            <CustomSelect
              options={reasonOptions}
              value={reasonId}
              onChange={setReasonId}
              placeholder="Selecione um motivo"
            />
          </div>

          <div className="form-group">
            <label htmlFor="refusal-justification" className="form-label">
              Justificativa do cancelamento (opcional):
            </label>
            <textarea
              id="refusal-justification"
              className="form-textarea"
              placeholder="Digite o motivo do cancelamento (opcional)..."
              value={justification}
              onChange={(e) => setJustification(e.target.value)}
              rows={4}
              style={{ backgroundColor: "var(--background-inputs)" }}
            />
          </div>

          <div className="form-actions">
            <Button variant="light" text="Cancelar" onClick={onClose} />
            <Button variant="danger" text="Sim, cancelar ordem" onClick={handleSubmit} />
          </div>
        </div>
      }
    />
  );
};

RefusalModal.propTypes = {
  order: PropTypes.object.isRequired,
  reasons: PropTypes.array,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default RefusalModal;
