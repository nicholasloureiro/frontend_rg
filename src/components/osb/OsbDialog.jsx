import { useEffect, useId, useRef } from "react";
import "./osb.css";

// Small dialog shell for the osb components. The shared Modal.jsx is being
// reworked on another branch (Esc, focus, labels — AM-15), so these dialogs
// carry the same behaviour themselves: Esc closes without losing input, focus
// goes to the first field, and the close button is labelled in pt-BR.
export default function OsbDialog({ title, onClose, children, footer, size = "md", busy = false }) {
  const titleId = useId();
  const panelRef = useRef(null);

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
      if (event.key === "Escape" && !busy) onClose?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  return (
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
    </div>
  );
}
