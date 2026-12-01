import Swal from "sweetalert2";

// Screens passed cancelButtonColor "#ffffff" with SweetAlert's white text, so
// "Cancelar" was invisible (the fixing CSS lived only in the lazily loaded
// Funcionarios.css). One mixin keeps both buttons readable; the outline cancel
// style lives once in index.css so screens that still call Swal directly are
// fixed too. Every dialog below leaves the cancel colour alone.

const ACCENT = "#1F3B4D";
// Darker than SweetAlert's #d33 so the white label keeps AA contrast.
export const DANGER = "#b42318";

export const appSwal = Swal.mixin({
  confirmButtonColor: ACCENT,
  cancelButtonText: "Cancelar",
  reverseButtons: true,
  buttonsStyling: true,
  customClass: { cancelButton: "app-swal-cancel" },
});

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
    // SweetAlert renders `title` as markup and titles here carry names staff typed (clients,
    // employees, reasons, vouchers): `titleText` keeps them text. Only an explicit `html` is markup,
    // and whoever builds it escapes the data with escapeHtml.
    titleText: title,
    ...(html ? { html } : { text }),
    icon: icon || (destructive ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: destructive ? DANGER : ACCENT,
    reverseButtons: true,
    // Destructive confirmations start focused on the safe choice (Krug K34):
    // an Enter pressed out of habit keeps the record instead of deleting it.
    focusCancel: destructive,
  };
}

export async function confirmDialog(options) {
  const result = await appSwal.fire(confirmOptions(options));
  return result.isConfirmed;
}

export const confirmDestructive = (options) =>
  confirmDialog({ cancelText: "Manter", ...options, destructive: true });

export const confirmAction = (options) =>
  confirmDialog({ cancelText: "Voltar", ...options, destructive: false });

export const TOAST_OPTIONS = {
  toast: true,
  position: "top-end",
  showConfirmButton: false,
  timer: 3000,
  timerProgressBar: true,
};

// Titles below often carry a name or a server message (which may echo a name), so they go in as
// text — `title` would run them as HTML.
// A success that needs no decision should not stop the attendant with "OK".
export const toastSuccess = (title) =>
  appSwal.fire({ ...TOAST_OPTIONS, icon: "success", titleText: title });

export const alertError = (title = "Não foi possível concluir", text) =>
  appSwal.fire({ icon: "error", titleText: title, text, confirmButtonText: "Entendi" });

export const alertWarning = (title, text) =>
  appSwal.fire({ icon: "warning", titleText: title, text, confirmButtonText: "Entendi" });

// Swal `html` renders markup; names typed by staff must not become tags.
export const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

export default appSwal;
