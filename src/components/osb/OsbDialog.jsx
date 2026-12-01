import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import "./osb.css";

// Small dialog shell for the osb components. The shared Modal.jsx is being
// reworked on another branch (Esc, focus, labels — AM-15), so these dialogs
// carry the same behaviour themselves: Esc closes without losing input, focus
// goes to the first field, Tab stays inside, focus returns to the opener on
// close, and the close button is labelled in pt-BR.
const FOCUSABLE =
  "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])";

export default function OsbDialog({ title, onClose, children, footer, size = "md", busy = false }) {
  const titleId = useId();
  const panelRef = useRef(null);

  // Remember who opened the dialog so focus goes back there on close.
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      if (opener && typeof opener.focus === "function" && document.contains(opener)) opener.focus();
    };
  }, []);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const first = panel.querySelector(
      "[data-autofocus], select:not([disabled]), input:not([disabled]), textarea:not([disabled])"
    );
    (first || panel).focus();
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      // A combobox inside the dialog handles its own Esc (closes its list)
      // and calls preventDefault; the dialog must not close on top of that.
      if (event.key === "Escape" && !busy && !event.defaultPrevented) {
        onClose?.();
        return;
      }
      if (event.key !== "Tab") return;
      // Keep Tab inside the modal (aria-modal is a promise, not a trap).
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = [...panel.querySelectorAll(FOCUSABLE)];
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panel.contains(active) || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  // Rendered on <body>: inside <main> (its own stacking context) the phone's
  // bottom bar covered the dialog's footer buttons.
  return createPortal(
    <div className="osb-backdrop">
      <div
        ref={panelRef}
        className={`osb-dialog osb-dialog--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="osb-dialog__header">
          <h2 id={titleId} className="osb-dialog__title">
            {title}
          </h2>
          <button type="button" className="osb-icon-btn" aria-label="Fechar" onClick={onClose} disabled={busy}>
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="osb-dialog__body">{children}</div>
        {footer && <footer className="osb-dialog__footer">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}
