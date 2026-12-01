import React, { useState } from "react";
import PropTypes from "prop-types";
import { Divider, Menu, MenuItem } from "@mui/material";
import { actionsFor } from "../../utils/orderPhase";

const ICONS = {
  editar: "pencil",
  atendente: "person-plus",
  produzida: "check2-circle",
  retirada: "box-arrow-right",
  devolvida: "box-arrow-in-left",
  pagamento: "cash-coin",
  imprimir: "printer",
  contrato: "file-earmark-text",
  reabrir: "arrow-counterclockwise",
  estorno: "arrow-return-left",
  fase: "arrow-repeat",
  desfazer: "arrow-counterclockwise",
  cancelar: "x-circle",
  excluir: "trash",
};

const ActionIcon = ({ id }) => <i className={`bi bi-${ICONS[id] || "dot"}`} aria-hidden="true"></i>;

// Text labels on every action (no tooltip exists on a phone) and the same set
// in cards and table. The card shows the everyday actions inline; the table,
// short on width, shows only the phase's main action and keeps the rest in
// "Mais". Destructive actions always come last, visually apart.
const OrderRowActions = ({ order, phase, isAdmin, layout = "card", busyAction, onAction }) => {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const actions = actionsFor(phase, { isAdmin, order });

  const inline =
    layout === "table"
      ? actions.slice(0, 1).filter((a) => a.tone !== "danger")
      : actions.filter((a) => !a.menu);
  const inlineIds = new Set(inline.map((a) => a.id));
  const inMenu = actions.filter((a) => !inlineIds.has(a.id));
  const inlineMain = inline.filter((a) => a.tone !== "danger");
  const inlineDanger = inline.filter((a) => a.tone === "danger");
  const menuMain = inMenu.filter((a) => a.tone !== "danger");
  const menuDanger = inMenu.filter((a) => a.tone === "danger");

  const run = (action, event) => {
    event.stopPropagation();
    setMenuAnchor(null);
    onAction(action.id, order, event);
  };

  const button = (action, extraClass = "") => (
    <button
      key={action.id}
      type="button"
      className={`order-action order-action--${action.tone} ${extraClass}`}
      onClick={(e) => run(action, e)}
      disabled={busyAction === action.id}
      // "Cancelar OS da OS #12" reads badly; that label already names the OS.
      aria-label={action.label.endsWith(" OS") ? `${action.label} #${order.id}` : `${action.label} da OS #${order.id}`}
    >
      <ActionIcon id={action.id} />
      <span>{busyAction === action.id && action.id === "imprimir" ? "Gerando..." : action.label}</span>
    </button>
  );

  return (
    // The row and the card open the OS on click; React bubbles events from
    // the menu's portal through here too, so they stop at this wrapper.
    <div
      className={`order-actions order-actions--${layout}`}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      role="group"
      aria-label={`Ações da OS #${order.id}`}
    >
      {inlineMain.map((action, i) => button(action, i === 0 ? "order-action--main" : ""))}
      {inMenu.length > 0 && (
        <>
          <button
            type="button"
            className="order-action order-action--default order-action--more"
            aria-haspopup="menu"
            aria-expanded={Boolean(menuAnchor)}
            aria-label={`Mais ações da OS #${order.id}`}
            onClick={(e) => {
              e.stopPropagation();
              setMenuAnchor(e.currentTarget);
            }}
          >
            <i className="bi bi-three-dots" aria-hidden="true"></i>
            <span>Mais</span>
          </button>
          <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
            {menuMain.map((action) => (
              <MenuItem key={action.id} onClick={(e) => run(action, e)} disabled={busyAction === action.id}>
                <span className="order-action-menu-item">
                  <ActionIcon id={action.id} />
                  {action.label}
                </span>
              </MenuItem>
            ))}
            {menuMain.length > 0 && menuDanger.length > 0 && <Divider />}
            {menuDanger.map((action) => (
              <MenuItem key={action.id} onClick={(e) => run(action, e)} sx={{ color: "#c62828" }}>
                <span className="order-action-menu-item">
                  <ActionIcon id={action.id} />
                  {action.label}
                </span>
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
      {inlineDanger.map((action) => button(action, "order-action--apart"))}
    </div>
  );
};

OrderRowActions.propTypes = {
  order: PropTypes.object.isRequired,
  phase: PropTypes.string.isRequired,
  isAdmin: PropTypes.bool,
  layout: PropTypes.oneOf(["card", "table"]),
  busyAction: PropTypes.string,
  onAction: PropTypes.func.isRequired,
};

export default OrderRowActions;
