import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import Swal from "sweetalert2";
import Modal from "../Modal";
import Button from "../Button";
import CustomSelect from "../CustomSelect";
import { toastSuccess } from "../../utils/swal";
import { apiErrorMessage } from "../../utils/apiError";
import { serviceOrderService } from "../../services/serviceOrderService";
import { getEmployees } from "../../services/employeeService";

const AssignAttendantModal = ({ order, onClose, onDone }) => {
  const [attendants, setAttendants] = useState([]);
  const [selected, setSelected] = useState(order.employee_id ? order.employee_id.toString() : "");
  const [loading, setLoading] = useState(true);
  const [isAssigning, setIsAssigning] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const employees = await getEmployees();
        const list = (Array.isArray(employees) ? employees : []).filter(
          (e) => (e.role === "ATENDENTE" || e.role === "ADMINISTRADOR") && e.active === true
        );
        if (alive) setAttendants(list);
      } catch (err) {
        console.error("Erro ao carregar atendentes para atribuição:", err);
        await Swal.fire({
          icon: "error",
          title: "Erro",
          text: "Não foi possível carregar os atendentes. Tente novamente.",
          confirmButtonColor: "#d33",
        });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const handleSubmit = async () => {
    if (!selected) {
      await Swal.fire({
        icon: "warning",
        title: "Atendente obrigatório",
        text: "Selecione um atendente para continuar.",
        confirmButtonColor: "#f44336",
      });
      return;
    }
    setIsAssigning(true);
    try {
      await serviceOrderService.updateServiceOrder(order.id, {
        ordem_servico: { employee_id: parseInt(selected) },
      });
      onClose();
      toastSuccess(`Atendente definido na OS #${order.id}`);
      onDone();
    } catch (error) {
      console.error("Erro ao atribuir atendente:", error);
      // After the rental only the admin may change the attendant; the API's
      // pt-BR reason says so, which a generic "try again" would hide.
      const forbidden = error?.response?.status === 403;
      await Swal.fire({
        icon: "error",
        title: forbidden ? "Sem permissão" : "Erro!",
        text: apiErrorMessage(error, "Não foi possível atribuir o atendente. Tente novamente."),
        confirmButtonColor: "#d33",
      });
      setIsAssigning(false);
    }
  };

  return (
    <Modal
      show
      onClose={onClose}
      onCloseX={onClose}
      title={`Atribuir atendente à OS #${order.id}`}
      bodyContent={
        <div>
          <p style={{ marginBottom: "12px", color: "var(--color-text-secondary)" }}>
            Selecione o atendente responsável pela ordem.
          </p>
          <div className="form-group mb-3">
            <label className="form-label">Atendente</label>
            <CustomSelect
              options={[
                { value: "", label: "Selecione um atendente" },
                ...attendants.map((f) => ({
                  value: f.id.toString(),
                  label: f.person?.name || f.name || `#${f.id}`,
                })),
              ]}
              value={selected}
              onChange={setSelected}
              placeholder="Selecione um atendente"
              disabled={loading || isAssigning}
            />
          </div>
          <div className="form-actions">
            <Button variant="light" text="Cancelar" onClick={onClose} disabled={isAssigning} />
            <Button
              variant="primary"
              text={isAssigning ? "Atribuindo..." : "Atribuir atendente"}
              onClick={handleSubmit}
              disabled={isAssigning}
            />
          </div>
        </div>
      }
    />
  );
};

AssignAttendantModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default AssignAttendantModal;
