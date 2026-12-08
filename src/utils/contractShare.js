import { capitalizeText } from "./capitalizeText";
import { phoneToApi } from "./phone";

// Pure helpers for "Enviar no WhatsApp": the shop sends the client a copy of
// the contract. On phones and tablets the PDF goes through the system share
// sheet (WhatsApp is listed there); elsewhere the PDF is downloaded and
// WhatsApp opens on the client's chat, so the attendant attaches it.

export function contractFileName(orderId) {
  const id = String(orderId ?? "").replace(/[^\w-]/g, "");
  return id ? `contrato-os-${id}.pdf` : "contrato-os.pdf";
}

// wa.me takes the full international number, digits only. phoneToApi already
// adds 55 to a national number; what is left without it (no DDD, a typo) would
// open a chat with a stranger, so it is dropped and the attendant picks the
// contact instead.
export function whatsappPhone(phone) {
  const stored = phoneToApi(phone);
  if (!stored) return "";
  const digits = stored.replace(/\D/g, "");
  if (stored.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? digits : "";
  return digits.startsWith("55") && (digits.length === 12 || digits.length === 13) ? digits : "";
}

export function whatsappMessage({ orderId, clientName } = {}) {
  const first = capitalizeText(String(clientName ?? "").trim().split(/\s+/)[0] || "");
  const hello = first ? `Olá, ${first}!` : "Olá!";
  const order = orderId ? ` (OS nº ${orderId})` : "";
  return `${hello} Segue o contrato da sua locação${order} na Roupa de Gala.`;
}

export function whatsappUrl({ phone, text }) {
  const number = whatsappPhone(phone);
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// The share sheet only helps if it can carry the file itself; sharing just a
// link would leave the client without the contract.
export function shareMode(nav, file) {
  if (!nav || typeof nav.share !== "function" || typeof nav.canShare !== "function") return "download";
  try {
    return nav.canShare({ files: [file] }) ? "share" : "download";
  } catch {
    return "download";
  }
}

// AbortError: the attendant closed the share sheet — nothing to report.
// NotAllowedError: the browser wants share() to follow a tap closely, and
// building the PDF took too long; one more tap (on a dialog) shares it.
export function shareErrorOutcome(error) {
  if (error?.name === "AbortError") return "cancelled";
  if (error?.name === "NotAllowedError") return "needs-gesture";
  return "failed";
}
