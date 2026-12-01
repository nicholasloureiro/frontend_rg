import React, { useState } from "react";
import PropTypes from "prop-types";
import OsbDialog from "../osb/OsbDialog";
import EventPicker from "../osb/EventPicker";
import eventService from "../../services/eventService";
import { alertWarning, toastSuccess } from "../../utils/swal";
import { apiErrorMessage } from "../../utils/apiError";
import { capitalizeText } from "../../utils/capitalizeText";

// "Vincular evento" from the list: the same picker as the OS form. The
// choice is only saved on the button, which says what will happen.
const LinkEventModal = ({ order, onClose, onDone }) => {
  const current = order.event_name
    ? { id: order.event_id ?? "atual", name: order.event_name, event_date: order.event_date }
    : null;
  const [choice, setChoice] = useState(current);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const unchanged = (choice?.id ?? null) === (current?.id ?? null);
  const unlinking = !choice && Boolean(current);

  const save = async () => {
    if (saving || unchanged) return;
    setSaving(true);
    setError("");
    try {
      const response = unlinking
        ? await eventService.desvincularOS(order.id)
        : await eventService.vincularOS(order.id, choice.id);
      onClose();
      toastSuccess(
        unlinking
          ? `OS #${order.id} sem evento`
          : `OS #${order.id} vinculada a ${capitalizeText(choice.name || "evento")}`
      );
      if (response?.warning) alertWarning("Evento vinculado", response.warning);
      onDone();
    } catch (err) {
      console.error("Erro ao vincular evento:", err);
      setError(apiErrorMessage(err) || "Não foi possível salvar o evento. Tente novamente.");
      setSaving(false);
    }
  };

  const label = saving
    ? "Salvando..."
    : unlinking
    ? "Desvincular evento"
    : choice
    ? `Vincular a ${capitalizeText(choice.name || "evento")}`
    : "Vincular evento";

  return (
    <OsbDialog
      title={`Evento da OS #${order.id}`}
      onClose={onClose}
      busy={saving}
      footer={
        <>
          <button type="button" className="osb-btn osb-btn--secondary" onClick={onClose} disabled={saving}>
            Voltar
          </button>
          <button
            type="button"
            className="osb-btn osb-btn--primary"
            onClick={save}
            disabled={saving || unchanged}
            aria-busy={saving}
          >
            {label}
          </button>
        </>
      }
    >
      <EventPicker value={choice} onChange={setChoice} />
      {error && (
        <p className="osb-error" role="alert">
          {error}
        </p>
      )}
    </OsbDialog>
  );
};

LinkEventModal.propTypes = {
  order: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
  onDone: PropTypes.func.isRequired,
};

export default LinkEventModal;
