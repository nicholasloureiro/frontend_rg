import React, { useEffect, useId, useRef } from 'react';
import '../styles/Modal.css';
import Button from './Button';

const FOCUSABLE = 'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

const Modal = ({ show, onClose, onCloseX, title, bodyContent, buttonText }) => {
  const titleId = useId();
  const dialogRef = useRef(null);
  const dismiss = onCloseX || onClose;

  // Esc and focus handling: keyboard users could not leave the dialog and
  // screen readers never announced it (aria-hidden sat on the dialog itself).
  useEffect(() => {
    if (!show) return undefined;
    const opener = document.activeElement;
    const root = dialogRef.current;
    const body = root?.querySelector('.modal-body-modal');
    const first = body?.querySelector(FOCUSABLE) || root?.querySelector(FOCUSABLE);
    if (first && typeof first.focus === 'function') first.focus();

    const onKeyDown = (event) => {
      // A dialog opened on top of this one (e.g. the voucher picker over the
      // pickup) handles its own Esc; it must not close this one as well.
      if (event.target?.closest?.('.osb-backdrop')) return;
      if (event.key === 'Escape' && dismiss) {
        event.stopPropagation();
        dismiss();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (opener && typeof opener.focus === 'function' && document.contains(opener)) opener.focus();
    };
    // Only re-run when the dialog opens/closes; a new dismiss closure each
    // render must not steal focus back to the first field while typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  if (!show) return null;

  return (
    <div className="modal fade show" style={{ display: 'block' }} tabIndex="-1">
      <div
        ref={dialogRef}
        className="modal-dialog-modal animate__animated animate__fadeIn"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-content-modal">

          <div className="modal-header-modal">
            <h5 className="modal-title-modal" id={titleId}>{title}</h5>
            {onCloseX && (
              <button type="button" className="close" aria-label="Fechar" title="Fechar" onClick={onCloseX} style={{ backgroundColor: 'transparent', border: 'none' }}>
                <span aria-hidden="true"><i className="bi bi-x" style={{ color: 'var(--color-text-primary)' }}></i></span>
              </button>
            )}
          </div>

          <div className="modal-body-modal">
            {bodyContent}
          </div>

          {onClose && buttonText && (
            <div className="modal-footer-modal">
              <Button text={buttonText} onClick={onClose} variant="primary" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Modal;
