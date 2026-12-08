import { PX_PER_MM, SHEET_PAGE, fitSheet, sheetContentSize } from "./sheetFit";

// The contract goes out as two A4 portrait pages, one per copy: page 1 "VIA DO
// CLIENTE", page 2 "VIA DA LOJA", same content. The shop asked for each copy
// on a single sheet; the old landscape layout with both copies side by side
// spread a long OS over several pages. The copy (components/os/OsContractSheet)
// is fitted by stepping its font down (utils/sheetFit) and painted once; both
// pages reuse that image so the two copies cannot differ.

export const VIAS = Object.freeze(["VIA DO CLIENTE", "VIA DA LOJA"]);

// The copy title is drawn by jsPDF in a band above the image, so one image
// serves both pages.
const BAND_MM = 6;

export function pdfLayout() {
  const content = sheetContentSize({ bandMm: BAND_MM });
  return {
    pageWidth: SHEET_PAGE.width,
    pageHeight: SHEET_PAGE.height,
    margin: SHEET_PAGE.margin,
    titleY: SHEET_PAGE.margin + 3.5,
    contentTop: SHEET_PAGE.margin + BAND_MM,
    contentWidth: content.widthMm,
    contentHeight: content.heightMm,
    contentWidthPx: content.widthPx,
    contentHeightPx: content.heightPx,
  };
}

// Where the image of a copy goes on the page, in mm. The copy is rendered at
// the content width in CSS px (so 1 px = 1/96 in on paper); a scale below 1
// shrinks it and keeps it centred.
export function placeSheet({ heightPx, scale = 1 }, layout = pdfLayout()) {
  const s = scale > 0 && scale < 1 ? scale : 1;
  const width = layout.contentWidth * s;
  const height = Math.min((heightPx / PX_PER_MM) * s, layout.contentHeight);
  return { x: layout.margin + (layout.contentWidth - width) / 2, y: layout.contentTop, width, height };
}

const measureHeight = (element) => element.getBoundingClientRect().height || element.scrollHeight || 0;

// `element` is a mounted OsContractSheet inside a host as wide as the page's
// content box (contractPdf renders it off-screen). Returns the PDF as a Blob.
export async function renderSheetPdf(element) {
  if (!element) throw new Error("Contrato não encontrado para gerar o PDF");
  const layout = pdfLayout();

  // Text measured before the web fonts load would come out taller or shorter
  // than what html2canvas paints.
  if (document.fonts?.ready) await document.fonts.ready;

  const fit = fitSheet((pt) => {
    element.style.setProperty("--sheet-font", `${pt}pt`);
    return measureHeight(element);
  }, layout.contentHeightPx);
  element.style.setProperty("--sheet-font", `${fit.fontPt}pt`);

  const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);

  const widthPx = element.getBoundingClientRect().width || layout.contentWidthPx;
  const heightPx = measureHeight(element);
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    width: widthPx,
    height: heightPx,
  });
  const image = canvas.toDataURL("image/png");
  const place = placeSheet({ heightPx: heightPx * (layout.contentWidthPx / widthPx), scale: fit.scale }, layout);

  const pdf = new jsPDF("p", "mm", "a4");
  VIAS.forEach((via, index) => {
    if (index > 0) pdf.addPage("a4", "p");
    // The same image object twice: jsPDF embeds it once.
    pdf.addImage(image, "PNG", place.x, place.y, place.width, place.height, "via", "FAST");
    pdf.setTextColor(0, 0, 0);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text(via, layout.margin, layout.titleY);
  });
  return pdf.output("blob");
}
