import React, { memo } from "react";
import PropTypes from "prop-types";
import { capitalizeText } from "../../utils/capitalizeText";
import { mascaraTelefoneInternacional } from "../../utils/Mascaras";
import { formatDateBR } from "../../utils/dateTime";
import { formatCurrency } from "../../utils/format";
import { toNumber } from "../../utils/money";
import { canLinkEvent, tabByKey } from "../../utils/orderPhase";
import OrderRowActions from "./OrderRowActions";
import EventLinkButton from "./EventLinkButton";

const Row = ({ label, children, className = "" }) => (
  <div className="info-row">
    <span className="label">{label}</span>
    <span className={`value ${className}`}>{children}</span>
  </div>
);

// The whole card opens the OS (keyboard too); the action buttons stop the
// click before it gets here.
const OrderCard = ({ order, phase, isAdmin, late, busyAction, selected, onToggleSelect, onOpen, onAction }) => {
  const tab = tabByKey(phase);
  const phone = order.client?.contacts?.[0]?.phone;
  const open = () => onOpen(order);

  return (
    <div
      className={`order-card ${late ? "order-card-delayed" : ""}`}
      role="link"
      tabIndex={0}
      aria-label={`Abrir OS #${order.id} de ${capitalizeText(order.client?.name || "cliente sem nome")}`}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) open();
      }}
    >
      <div className="order-header">
        <div className="order-id">
          {onToggleSelect && (
            <input
              type="checkbox"
              className="order-select"
              checked={Boolean(selected)}
              onChange={() => onToggleSelect(order.id)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              aria-label={`Selecionar OS #${order.id}`}
            />
          )}
          <span>OS #{order.id}</span>
          {order.order_date && (
            <span className="order-attendance">Atendimento {formatDateBR(order.order_date)}</span>
          )}
          {late && (
            <span className="delayed-badge">
              <i className="bi bi-exclamation-triangle-fill" aria-hidden="true"></i>
              ATRASADO
            </span>
          )}
        </div>
        <span className="status-badge" style={{ backgroundColor: tab?.color }}>
          {tab?.label}
        </span>
      </div>

      <div className="order-content">
        <div className="order-info">
          <Row label="Cliente:">{capitalizeText(order.client?.name)}</Row>
          {phone && <Row label="Telefone:">{mascaraTelefoneInternacional(phone)}</Row>}
          {(order.event_name || canLinkEvent(phase)) && (
            // The link sits outside the truncated value so a long event
            // name never hides it.
            <div className="info-row info-row--event">
              <span className="label">Evento:</span>
              <span className="info-row-event">
                <span className="value" title={order.event_name ? capitalizeText(order.event_name) : undefined}>
                  {order.event_name ? capitalizeText(order.event_name) : "—"}
                </span>
                {canLinkEvent(phase) && <EventLinkButton order={order} onAction={onAction} />}
              </span>
            </div>
          )}
          {order.retirada_date && (
            <Row label="Data da Retirada:" className={late && phase === "AGUARDANDO_RETIRADA" ? "is-late" : ""}>
              {formatDateBR(order.retirada_date)}
            </Row>
          )}
          {order.devolucao_date && (
            <Row label="Data da Devolução:" className={late && (phase === "AGUARDANDO_DEVOLUCAO" || phase === "ATRASADO") ? "is-late" : ""}>
              {formatDateBR(order.devolucao_date)}
            </Row>
          )}
          {order.renter_role && <Row label="Papel no Evento:">{capitalizeText(order.renter_role)}</Row>}
          {order.employee_name && <Row label="Atendente Responsável:">{capitalizeText(order.employee_name)}</Row>}
          {phase === "RECUSADA" && order.justification_reason && (
            <Row label="Motivo da Recusa:" className="justification-reason">
              {capitalizeText(order.justification_reason)}
            </Row>
          )}
          {phase === "RECUSADA" && order.justification_refusal && (
            <Row label="Justificativa da Recusa:" className="justification-refusal">
              {capitalizeText(order.justification_refusal)}
            </Row>
          )}
          {phase === "CANCELADA" && order.data_cancelamento && (
            <Row label="Cancelada em:">{formatDateBR(order.data_cancelamento)}</Row>
          )}
          {phase === "CANCELADA" && order.justification_reason && (
            <Row label="Motivo do cancelamento:">{capitalizeText(order.justification_reason)}</Row>
          )}
          {phase === "ATRASADO" && order.justificativa_atraso && (
            <Row label="Motivo do Atraso:" className="justification-delay">
              {capitalizeText(order.justificativa_atraso)}
            </Row>
          )}
        </div>

        <div className="order-payment">
          <div className="payment-row">
            <span className="label">Valor Total:</span>
            <span className="value total">{formatCurrency(toNumber(order.total_value))}</span>
          </div>
          <div className="payment-row">
            <span className="label">Pago:</span>
            <span className="value">{formatCurrency(toNumber(order.advance_payment))}</span>
          </div>
          <div className="payment-row">
            <span className="label">Restante:</span>
            <span className={`value remaining ${toNumber(order.remaining_payment) > 0 ? "is-owed" : ""}`}>
              {formatCurrency(toNumber(order.remaining_payment))}
            </span>
          </div>
        </div>
      </div>

      <div className="order-footer">
        <OrderRowActions
          order={order}
          phase={phase}
          isAdmin={isAdmin}
          layout="card"
          busyAction={busyAction}
          onAction={onAction}
        />
      </div>
    </div>
  );
};

OrderCard.propTypes = {
  order: PropTypes.object.isRequired,
  phase: PropTypes.string.isRequired,
  isAdmin: PropTypes.bool,
  late: PropTypes.bool,
  busyAction: PropTypes.string,
  selected: PropTypes.bool,
  onToggleSelect: PropTypes.func,
  onOpen: PropTypes.func.isRequired,
  onAction: PropTypes.func.isRequired,
};

export default memo(OrderCard);
