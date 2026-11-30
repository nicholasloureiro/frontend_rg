import { useEffect, useRef } from "react";
import Modal from "../Modal";

// Wraps the app's Modal (same pattern as CreateEventModal) and adds what the
// counter needs from the keyboard: Esc closes, focus starts on the first field.
const FormDialog = ({ show, title, onClose, busy = false, children }) => {
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!show) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    const id = setTimeout(() => {
      bodyRef.current?.querySelector("input, select, textarea")?.focus();
    }, 50);
    return () => {
      document.removeEventListener("keydown", onKey);
      clearTimeout(id);
    };
  }, [show, busy, onClose]);

  return (
    <Modal
      show={show}
      title={title}
      onCloseX={busy ? undefined : onClose}
      bodyContent={
        <div ref={bodyRef} className="adm">
          {children}
        </div>
      }
    />
  );
};

export default FormDialog;
