import Swal from "sweetalert2";

// SweetAlert's default cancel button rendered white-on-white in this app (the
// fixing CSS lived only in the lazily loaded Funcionarios.css). Explicit
// colours here make both buttons readable on every screen that uses this mixin.
export const appSwal = Swal.mixin({
  confirmButtonColor: "#1F3B4D",
  cancelButtonColor: "#e9ecef",
  cancelButtonText: "Voltar",
  reverseButtons: true,
  customClass: { cancelButton: "app-swal-cancel" },
  didOpen: (popup) => {
    const cancel = popup.querySelector(".swal2-cancel");
    if (cancel) cancel.style.color = "#212529";
  },
});

// Destructive confirmations start focused on the safe choice (Krug K34): an
// Enter pressed out of habit keeps the record instead of deleting it.
export async function confirmDestructive({ title, text, html, confirmText, cancelText = "Manter" }) {
  const result = await appSwal.fire({
    icon: "warning",
    title,
    text,
    html,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: "#b42318",
    focusCancel: true,
  });
  return result.isConfirmed;
}

export async function confirmAction({ title, text, html, confirmText, cancelText = "Voltar" }) {
  const result = await appSwal.fire({
    icon: "question",
    title,
    text,
    html,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
  });
  return result.isConfirmed;
}

export const toastSuccess = (title) =>
  appSwal.fire({
    toast: true,
    position: "top-end",
    icon: "success",
    title,
    showConfirmButton: false,
    timer: 2500,
  });

export const alertError = (title, text) =>
  appSwal.fire({ icon: "error", title, text, confirmButtonText: "Entendi" });

// Swal `html` renders markup; names typed by staff must not become tags.
export const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
