import { useEffect, useRef } from "react";
import Modal from "../Modal";

// Wraps the app's Modal, which already closes on Esc (only while onCloseX is
// set, so a busy dialog stays open). Listening for Esc here too called
// onClose twice. What stays is the focus preference: the first form field,
// not the close button.
const FormDialog = ({ show, title, onClose, busy = false, children }) => {
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!show) return undefined;
    const id = setTimeout(() => {
      bodyRef.current?.querySelector("input, select, textarea")?.focus();
    }, 50);
    return () => clearTimeout(id);
  }, [show]);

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
