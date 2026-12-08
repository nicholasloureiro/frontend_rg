import { appSwal } from "./swal";
import { buildContractPdf, downloadBlob } from "./contractPdf";
import { shareErrorOutcome, shareMode, whatsappMessage, whatsappUrl } from "./contractShare";

// "Enviar no WhatsApp": builds the contract PDF and hands it to the client.
// Phones/tablets: the system share sheet with the file (WhatsApp is listed).
// Desktop: the PDF is downloaded and WhatsApp Web opens on the client's chat
// with the greeting typed; the attendant attaches the file.
// Returns "shared" | "cancelled" | "downloaded"; throws only if the PDF
// cannot be built.

export const DOWNLOAD_HINT = "O PDF foi baixado; anexe na conversa do WhatsApp.";

// Dialogs, injectable so the flow can be tested without SweetAlert.
export const contractShareUi = {
  // share() refused for lack of a recent tap: one more tap, inside the click
  // handler (preConfirm), is what the browser asks for.
  async shareAfterTap(share) {
    const result = await appSwal.fire({
      icon: "info",
      titleText: "Contrato pronto",
      text: "Toque em Enviar para escolher o WhatsApp.",
      showCancelButton: true,
      confirmButtonText: "Enviar",
      preConfirm: share,
    });
    return result.isConfirmed ? result.value : "cancelled";
  },
  // A blocked pop-up (window.open after the PDF took a while) gets a button,
  // whose click counts as the tap the browser wanted.
  async downloaded({ opened, open }) {
    await appSwal.fire({
      icon: "success",
      titleText: "Contrato baixado",
      text: DOWNLOAD_HINT,
      confirmButtonText: opened ? "Entendi" : "Abrir WhatsApp",
      preConfirm: opened ? undefined : open,
    });
  },
};

function openWindow(win, url) {
  // "noopener" in the features makes open() return null even when it worked,
  // which would hide a blocked pop-up; the opener is cut by hand instead.
  const tab = win.open(url, "_blank");
  if (tab) tab.opener = null;
  return Boolean(tab);
}

export async function sendContractOnWhatsApp({
  sheetProps,
  phone,
  clientName,
  nav = typeof navigator === "undefined" ? undefined : navigator,
  win = window,
  build = buildContractPdf,
  download = downloadBlob,
  ui = contractShareUi,
}) {
  const { blob, fileName } = await build(sheetProps);
  const orderId = sheetProps?.orderId;
  const text = whatsappMessage({ orderId, clientName });
  const file = new File([blob], fileName, { type: "application/pdf" });

  if (shareMode(nav, file) === "share") {
    const share = () =>
      nav.share({ files: [file], title: orderId ? `Contrato da OS nº ${orderId}` : "Contrato", text }).then(
        () => "shared",
        (error) => shareErrorOutcome(error)
      );
    let outcome = await share();
    if (outcome === "needs-gesture") outcome = await ui.shareAfterTap(share);
    if (outcome === "shared" || outcome === "cancelled") return outcome;
    // Any other failure: the download path below still gets the PDF out.
  }

  download(blob, fileName);
  const url = whatsappUrl({ phone, text });
  const opened = openWindow(win, url);
  // Not awaited: the PDF is done, so the button should stop saying
  // "Gerando PDF…" while the hint is on screen.
  Promise.resolve(ui.downloaded({ opened, open: () => openWindow(win, url) })).catch(() => {});
  return "downloaded";
}
