import React, { useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import Modal from "../Modal";
import Button from "../Button";
import { toastSuccess } from "../../utils/swal";
import { serviceOrderService } from "../../services/serviceOrderService";
import { paymentMethodOptions } from "../../utils/paymentMethods";

// Same canonical keys as every other payment dialog; money given back is
// never a voucher.
const REFUND_METHODS = paymentMethodOptions().filter((m) => m.value !== "voucher");

const RefundModal = ({ order, onClose, onDone }) => {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("");
  const [motivo, setMotivo] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      Swal.fire({ title: "Valor inválido", text: "Informe o valor do estorno.", icon: "warning" });
      return;
    }
    setIsProcessing(true);
    try {
      await serviceOrderService.refundServiceOrder(order.id, {
        amount: parseFloat(amount),
        forma_pagamento: method,
        motivo,
      });
      onClose();
      toastSuccess(`Estorno lançado na OS #${order.id}`);
      onDone();
    } catch (error) {
      Swal.fire({ title: "Erro", text: error.response?.data?.error || "Erro ao lançar estorno.", icon: "error" });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      show
      onCloseX={onClose}
      title={`Lançar Estorno - OS #${order.id}`}
      bodyContent={
        <div>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label htmlFor="refund-amount">Valor do estorno (R$)</label>
            <input
              id="refund-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
              className="form-control"
            />
          </div>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label htmlFor="refund-method">Forma de pagamento</label>
            <select
              id="refund-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="form-control"
            >
              <option value="">Selecione</option>
              {REFUND_METHODS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label htmlFor="refund-motivo">Motivo do estorno</label>
            <textarea
              id="refund-motivo"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Descreva o motivo do estorno"
              className="form-control"
              rows={3}
            />
          </div>
          <div className="form-actions">
            <Button variant="light" text="Cancelar" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={isProcessing ? "Processando..." : "Confirmar Estorno"}
              onClick={handleSubmit}
              disabled={isProcessing}
              style={{ background: "#ff9800", border: "none" }}
            />
          </div>
        </div>
      }
    />
  );
};

RefundModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default RefundModal;
