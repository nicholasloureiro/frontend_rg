import React from "react";
import PropTypes from "prop-types";

// Sits next to the event name in cards and table rows, where the attendant
// is already looking. The row/card opens the OS on click, so this stops it.
const EventLinkButton = ({ order, onAction }) => {
  const linked = Boolean(order.event_name);
  return (
    <button
      type="button"
      className="order-event-link"
      onClick={(e) => {
        e.stopPropagation();
        onAction("evento", order, e);
      }}
      onKeyDown={(e) => e.stopPropagation()}
      aria-label={`${linked ? "Trocar evento" : "Vincular evento"} da OS #${order.id}`}
    >
      {linked ? "Trocar" : "Vincular evento"}
    </button>
  );
};

EventLinkButton.propTypes = {
  order: PropTypes.object.isRequired,
  onAction: PropTypes.func.isRequired,
};

export default EventLinkButton;
