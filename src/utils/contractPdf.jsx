import React from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import OsContractSheet from "../components/os/OsContractSheet";
import { renderSheetPdf, pdfLayout } from "./osPdf";
import { contractFileName } from "./contractShare";

// Builds the contract PDF from the OS data (the props OsPrintPreview takes),
// not from what is on screen: the OS page, the list's print and the contract
// page all need it, and only the OS page has a preview mounted. The copy is
// rendered off-screen at the page's content width and removed afterwards.

export async function buildContractPdf(sheetProps) {
  // A contract without clauses is not a contract; better to fail than to hand
  // the client a sheet that says "Carregando…".
  if (!sheetProps?.contract) throw new Error("O texto do contrato ainda não foi carregado");

  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = `
    position: fixed; top: 0; left: -10000px; width: ${pdfLayout().contentWidthPx}px;
    background: #fff; z-index: -1; overflow: visible;
  `;
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    // Callers are click handlers and promise chains, never a render, so a
    // synchronous commit is safe and the copy is in the DOM on the next line.
    flushSync(() => root.render(<OsContractSheet {...sheetProps} />));
    const blob = await renderSheetPdf(host.querySelector("[data-os-sheet]"));
    return { blob, fileName: contractFileName(sheetProps.orderId) };
  } finally {
    root.unmount();
    host.remove();
  }
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking right away cancels the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// "Imprimir OS": downloads the two-page PDF and returns its file name.
export async function saveContractPdf(sheetProps) {
  const { blob, fileName } = await buildContractPdf(sheetProps);
  downloadBlob(blob, fileName);
  return fileName;
}
