import Swal from "sweetalert2";

// Screens passed cancelButtonColor "#fff": SweetAlert paints the cancel text
// white, so the safe choice vanished. The readable outline now lives in
// index.css (.swal2-cancel) and every dialog built here leaves the colour alone.

const ACCENT = "#1F3B4D";
const DANGER = "#d33";

export function confirmOptions({
  title,
  text,
  html,
  confirmText = "Confirmar",
  cancelText = "Manter como está",
  destructive = false,
  icon,
} = {}) {
  return {
    title,
    ...(html ? { html } : { text }),
    icon: icon || (destructive ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: destructive ? DANGER : ACCENT,
    reverseButtons: true,
    // The safe option is the default for anything that cannot be undone.
    focusCancel: destructive,
  };
}

export async function confirmDialog(options) {
  const result = await Swal.fire(confirmOptions(options));
  return result.isConfirmed;
}

export const TOAST_OPTIONS = {
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
};

const toast = Swal.mixin(TOAST_OPTIONS);

// A success that needs no decision should not stop the attendant with "OK".
export const showToast = (title, icon = "success") => toast.fire({ title, icon });

export const showError = (text, title = "Não foi possível concluir") =>
  Swal.fire({ icon: "error", title, text, confirmButtonText: "Entendi", confirmButtonColor: ACCENT });

export const showWarning = (title, text) =>
  Swal.fire({ icon: "warning", title, text, confirmButtonText: "Entendi", confirmButtonColor: ACCENT });
