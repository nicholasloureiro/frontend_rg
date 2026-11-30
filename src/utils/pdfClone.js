import { todaySaoPaulo } from "./dateTime";

// Every PDF-only rule in OrdemServico.css is written as
// `#os-preview[data-pdf-target="true"] ...`, so the copy handed to html2canvas
// must keep BOTH the id and the marker; onclone finds the copy by the marker,
// which is unique, so the transient duplicate id is harmless.
export const PDF_TARGET_ATTR = "data-pdf-target";
export const PDF_TARGET_SELECTOR = `[${PDF_TARGET_ATTR}="true"]`;

const CLONE_STYLE = `
  width: 800px !important;
  max-width: 800px !important;
  height: auto !important;
  background: white !important;
  color: black !important;
  transform: none !important;
  overflow: visible !important;
  position: relative !important;
  top: 0 !important;
  left: 0 !important;
  margin: 0 !important;
  padding: 20px !important;
  box-shadow: none !important;
  border: 1px solid #ddd !important;
  border-radius: 0 !important;
`;

export function buildPdfClone(previewElement) {
  const clone = previewElement.cloneNode(true);
  clone.setAttribute(PDF_TARGET_ATTR, "true");
  clone.style.cssText = CLONE_STYLE;
  return clone;
}

// toISOString() is UTC: after 21:00 in the store the file carried tomorrow's date.
export const pdfFileName = (orderId, now = new Date()) =>
  `OS_${orderId || "Nova"}_${todaySaoPaulo(now)}.pdf`;
