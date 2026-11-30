import Swal from 'sweetalert2';

// Screens passed cancelButtonColor "#ffffff" with SweetAlert's white text, so
// "Cancelar" was invisible and only the confirm button showed. One mixin keeps
// both buttons readable; the outline cancel style lives in index.css.
export const appSwal = Swal.mixin({
  confirmButtonColor: '#1F3B4D',
  cancelButtonText: 'Cancelar',
  reverseButtons: true,
  buttonsStyling: true,
  customClass: { cancelButton: 'app-swal-cancel' },
});

// Destructive confirmations keep focus on the safe option, so a stray Enter
// never deletes anything.
export async function confirmDestructive({ title, html, text, confirmText, cancelText = 'Manter' }) {
  const result = await appSwal.fire({
    icon: 'warning',
    title,
    html,
    text,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    confirmButtonColor: '#b91c1c',
    focusCancel: true,
  });
  return result.isConfirmed;
}

export default appSwal;
