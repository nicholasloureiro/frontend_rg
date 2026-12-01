import React, { useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import Modal from "../Modal";
import Button from "../Button";
import { toastSuccess } from "../../utils/swal";
import { serviceOrderService } from "../../services/serviceOrderService";

const AddPaymentModal = ({ order, onClose, onDone }) => {
  const [forms, setForms] = useState([{ amount: "", forma_pagamento: "" }]);
  const [isProcessing, setIsProcessing] = useState(false);

  const update = (idx, field, value) =>
    setForms(forms.map((f, i) => (i === idx ? { ...f, [field]: value } : f)));

  const handleSubmit = async () => {
    const valid = forms.filter((f) => f.amount && parseFloat(f.amount) > 0 && f.forma_pagamento);
    if (valid.length === 0) {
      Swal.fire({ title: "Dados incompletos", text: "Adicione pelo menos um pagamento com valor e forma.", icon: "warning" });
      return;
    }
    setIsProcessing(true);
    try {
      await serviceOrderService.addPayment(
        order.id,
        valid.map((f) => ({ amount: parseFloat(f.amount), forma_pagamento: f.forma_pagamento }))
      );
      onClose();
      toastSuccess(`Pagamento registrado na OS #${order.id}`);
      onDone();
    } catch (error) {
      Swal.fire({ title: "Erro", text: error.response?.data?.error || "Erro ao registrar pagamento.", icon: "error" });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      show
      onCloseX={onClose}
      title={`Adicionar Pagamento - OS #${order.id}`}
      bodyContent={
        <div>
          <p style={{ fontSize: 14, marginBottom: 16 }}>
            Valor restante: <strong>R$ {parseFloat(order.remaining_payment || 0).toFixed(2)}</strong>
          </p>
          {forms.map((form, idx) => (
            <div key={idx} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
              <input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Valor"
                value={form.amount}
                onChange={(e) => update(idx, "amount", e.target.value)}
                className="form-control"
                style={{ flex: 1 }}
              />
              <select
                value={form.forma_pagamento}
                onChange={(e) => update(idx, "forma_pagamento", e.target.value)}
                className="form-control"
                style={{ flex: 1 }}
              >
                <option value="">Forma</option>
                <option value="PIX">PIX</option>
                <option value="DINHEIRO">Dinheiro</option>
                <option value="CREDITO">Crédito</option>
                <option value="DEBITO">Débito</option>
                <option value="TRANSFERENCIA">Transferência</option>
              </select>
              {forms.length > 1 && (
                <button
                  type="button"
                  onClick={() => setForms(forms.filter((_, i) => i !== idx))}
                  style={{ border: "none", background: "none", color: "#d33", cursor: "pointer", fontSize: 18 }}
                >
                  &times;
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setForms([...forms, { amount: "", forma_pagamento: "" }])}
            style={{
              border: "1px dashed #ccc",
              background: "none",
              padding: "6px 12px",
              borderRadius: 4,
              cursor: "pointer",
              marginBottom: 16,
              fontSize: 13,
            }}
          >
            + Adicionar forma de pagamento
          </button>
          <div className="form-actions">
            <Button variant="light" text="Cancelar" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={isProcessing ? "Processando..." : "Confirmar Pagamento"}
              onClick={handleSubmit}
              disabled={isProcessing}
              style={{ background: "#4caf50", border: "none" }}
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
