import React, { useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import Modal from "../Modal";
import Button from "../Button";
import CustomSelect from "../CustomSelect";
import { serviceOrderService } from "../../services/serviceOrderService";

const currencyFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatCurrency = (value) => currencyFormatter.format(value || 0);

const parseCurrencyValue = (rawStr) => {
  const numStr = rawStr.replace(/[^0-9,]/g, "").replace(",", ".");
  return parseFloat(numStr) || 0;
};

const computeRemainingTotal = (forms) => forms.reduce((sum, f) => sum + parseCurrencyValue(f.amount), 0);

const METHOD_OPTIONS = [
  { value: "", label: "Selecione" },
  { value: "credito", label: "Crédito" },
  { value: "debito", label: "Débito" },
  { value: "pix", label: "PIX" },
  { value: "dinheiro", label: "Dinheiro" },
  { value: "voucher", label: "Voucher" },
];

const PickupModal = ({ order, onClose, onDone }) => {
  const [receiveRemainingPayment] = useState(order.remaining_payment > 0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [forms, setForms] = useState([{ amount: "", forma_pagamento: "" }]);

  const toggleSecondForm = () => {
    setForms(forms.length === 1 ? [...forms, { amount: "", forma_pagamento: "" }] : [forms[0]]);
  };

  const updateForm = (index, field, value) => {
    const updated = [...forms];
    if (field === "amount") {
      const numericValue = value.replace(/\D/g, "");
      updated[index] = {
        ...updated[index],
        amount: (Number(numericValue) / 100).toLocaleString("pt-BR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
      };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setForms(updated);
  };

  const handleSubmit = async () => {
    setIsProcessing(true);
    try {
      onClose();
      if (order.remaining_payment > 0 && receiveRemainingPayment) {
        const formsWithData = forms.filter((f) => f.amount || f.forma_pagamento);
        if (formsWithData.length === 0) {
          await Swal.fire({
            title: "Pagamento obrigatório",
            text: "Por favor, informe o valor e a forma de pagamento.",
            icon: "warning",
            confirmButtonColor: "#CBA135",
          });
          return;
        }
        if (formsWithData.some((f) => !f.amount || !f.forma_pagamento)) {
          await Swal.fire({
            title: "Dados incompletos",
            text: "Por favor, preencha o valor e a forma de pagamento para todas as formas adicionadas.",
            icon: "warning",
            confirmButtonColor: "#CBA135",
          });
          return;
        }
        const totalPaid = computeRemainingTotal(formsWithData);
        const remainingValue = parseFloat(order.remaining_payment);
        if (Math.abs(totalPaid - remainingValue) > 0.01) {
          await Swal.fire({
            title: "Valor incorreto",
            text: `O total informado (${formatCurrency(totalPaid)}) não corresponde ao valor restante (${formatCurrency(
              remainingValue
            )}).`,
            icon: "warning",
            confirmButtonColor: "#CBA135",
          });
          return;
        }
      }

      const paymentData =
        order.remaining_payment > 0 && receiveRemainingPayment
          ? {
              receiveRemainingPayment: true,
              paymentForms: forms
                .filter((f) => f.amount && f.forma_pagamento)
                .map((f) => ({ amount: parseCurrencyValue(f.amount), forma_pagamento: f.forma_pagamento })),
              remainingAmount: order.remaining_payment,
            }
          : null;

      await serviceOrderService.pickUpServiceOrder(order.id, paymentData);

      const paymentDetails =
        paymentData?.paymentForms?.map((f) => `${formatCurrency(f.amount)} via ${f.forma_pagamento}`).join(" + ") ||
        "";
      await Swal.fire({
        title: "Retirada confirmada!",
        text: `Ordem #${order.id} marcada como retirada${
          paymentDetails ? `. Pagamento recebido: ${paymentDetails}` : ""
        }.`,
        icon: "success",
        confirmButtonColor: "#CBA135",
      });
      onDone();
    } catch (error) {
      console.error("Erro ao marcar como retirada:", error);
      await Swal.fire({
        title: "Erro!",
        text: "Não foi possível marcar a ordem como retirada. Tente novamente.",
        icon: "error",
        confirmButtonColor: "#f44336",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const total = computeRemainingTotal(forms);

  return (
    <Modal
      show
      onClose={onClose}
      onCloseX={onClose}
      title="Confirmar Retirada"
      bodyContent={
        <div>
          {order.remaining_payment > 0 && (
            <div
              style={{
                border: "2px solid #cba135",
                borderRadius: "8px",
                padding: "16px",
                marginBottom: "20px",
                backgroundColor: "var(--color-bg-secondary)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", marginBottom: "12px", color: "#cba135" }}>
                <strong>Valor Restante para Receber</strong>
              </div>
              <div style={{ fontSize: "20px", fontWeight: "bold", color: "#f44336", marginBottom: "16px" }}>
                {formatCurrency(order.remaining_payment)}
              </div>

              {receiveRemainingPayment && (
                <div>
                  {forms.map((form, index) => (
                    <div key={index} style={{ marginBottom: "16px" }}>
                      <label className="form-label" style={{ margin: "0 0 8px" }}>
                        Forma de Pagamento {forms.length > 1 ? `#${index + 1}` : ""}
                        <span style={{ color: "#f44336" }}> *</span>
                      </label>
                      <div style={{ display: "flex", gap: "12px", marginBottom: "8px" }}>
                        <div style={{ flex: 1 }}>
                          <input
                            type="text"
                            placeholder="R$ 0,00"
                            value={form.amount}
                            onChange={(e) => updateForm(index, "amount", e.target.value)}
                            className="form-control"
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <CustomSelect
                            value={form.forma_pagamento}
                            onChange={(value) => updateForm(index, "forma_pagamento", value)}
                            options={METHOD_OPTIONS}
                            placeholder="Forma de pagamento"
                          />
                        </div>
                      </div>
                    </div>
                  ))}

                  <div style={{ justifyContent: "flex-end", display: "flex" }}>
                    <small onClick={toggleSecondForm} style={{ cursor: "pointer", color: "var(--color-accent)" }}>
                      {forms.length === 1 ? "+ Adicionar 2ª forma" : "- Remover 2ª forma"}
                    </small>
                  </div>

                  <div
                    style={{
                      marginTop: "16px",
                      padding: "12px",
                      backgroundColor: "var(--color-bg-tertiary)",
                      borderRadius: "6px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontWeight: "500", color: "var(--color-text-secondary)" }}>Total informado:</span>
                    <span
                      style={{
                        fontSize: "18px",
                        fontWeight: "bold",
                        color: Math.abs(total - order.remaining_payment) < 0.01 ? "#4caf50" : "#f44336",
                      }}
                    >
                      {formatCurrency(total)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div
            style={{
              background: "var(--color-bg-secondary)",
              padding: "12px",
              borderRadius: "6px",
              marginBottom: "20px",
              fontSize: "14px",
              color: "var(--color-text-primary)",
            }}
          >
            <strong>Confirmação:</strong> Ao confirmar, a ordem será marcada como retirada
            {order.remaining_payment > 0 && receiveRemainingPayment && " e o pagamento restante será registrado"}.
          </div>

          <div className="form-actions">
            <Button variant="light" text="Cancelar" onClick={onClose} disabled={isProcessing} />
            <Button
              variant="primary"
              text={isProcessing ? "Processando..." : "Confirmar Retirada"}
              onClick={handleSubmit}
              disabled={isProcessing}
              style={{ background: "#CBA135", border: "none" }}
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
