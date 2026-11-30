import { buildPdfClone, pdfFileName, PDF_TARGET_SELECTOR } from "./pdfClone";

// The OS prints as two identical copies ("via do cliente" and "via da loja")
// side by side on landscape A4. The old generator painted one tall image per
// copy and shifted it up on every page, which cut blocks (a suit, a clause) in
// half and painted page 2+ over the copy titles. Now the rendered preview is
// sliced at the boundaries of the elements marked `data-pdf-block` (or the
// children of a `data-pdf-blocks="children"` container), and every slice is
// drawn inside its own content area below the titles.

const RENDER_WIDTH_PX = 800;
export const PDF_BLOCK_SELECTOR = '[data-pdf-block], [data-pdf-blocks="children"] > *';

export function pdfLayout() {
  const pageWidth = 297;
  const pageHeight = 210;
  const margin = 10;
  const gap = 10;
  const titleY = 8;
  const contentTop = 12;
  const viaWidth = (pageWidth - 2 * margin - gap) / 2;
  const contentHeight = pageHeight - contentTop - margin;
  return {
    pageWidth,
    pageHeight,
    margin,
    gap,
    titleY,
    contentTop,
    contentHeight,
    viaWidth,
    leftX: margin,
    rightX: margin + viaWidth + gap,
    // Height of one page expressed in px of the rendered element, which is
    // scaled so that `elementWidthPx` fills one copy's width.
    pageHeightPx: (elementWidthPx) => (contentHeight * elementWidthPx) / viaWidth,
  };
}

// Where each new page starts, in px from the top of the element. A block that
// would cross the bottom of the page starts the next page instead; a block
// taller than a page is cut every pageHeightPx from its own top, since there
// is no better place. `totalHeight` covers padding after the last block.
export function computePageBreaks(blockOffsets, pageHeightPx, totalHeight) {
  if (!(pageHeightPx > 0)) return [];
  const blocks = (blockOffsets || [])
    .filter((b) => b && b.bottom > b.top)
    .sort((a, b) => a.top - b.top || a.bottom - b.bottom);
  const breaks = [];
  let pageStart = 0;
  for (const block of blocks) {
    // Content between blocks taller than a page has no safe cut point; cutting
    // at page height at least keeps every slice on the paper.
    while (block.top - pageStart > pageHeightPx) {
      pageStart += pageHeightPx;
      breaks.push(pageStart);
    }
    if (block.bottom - pageStart <= pageHeightPx) continue;
    if (block.top > pageStart) {
      pageStart = block.top;
      breaks.push(pageStart);
    }
    while (block.bottom - pageStart > pageHeightPx) {
      pageStart += pageHeightPx;
      breaks.push(pageStart);
    }
  }
  const end = Math.max(totalHeight || 0, ...blocks.map((b) => b.bottom), 0);
  while (end - pageStart > pageHeightPx) {
    pageStart += pageHeightPx;
    breaks.push(pageStart);
  }
  return breaks;
}

export function pageSlices(breaks, totalHeight) {
  const starts = [0, ...breaks];
  return starts.map((start, i) => ({ start, end: i + 1 < starts.length ? starts[i + 1] : totalHeight }));
}

function measureBlocks(root) {
  const origin = root.getBoundingClientRect().top;
  return [...root.querySelectorAll(PDF_BLOCK_SELECTOR)].map((el) => {
    const rect = el.getBoundingClientRect();
    return { top: rect.top - origin, bottom: rect.bottom - origin };
  });
}

function sliceCanvas(canvas, startPx, endPx) {
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = Math.max(1, Math.round(endPx - startPx));
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, startPx, canvas.width, out.height, 0, 0, out.width, out.height);
  return out;
}

const nextFrame = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Renders `element` (the live #os-preview) to a two-copy landscape PDF and
// downloads it. Throws on failure so the caller can tell the attendant.
export async function generateOsPdf(element, { orderId } = {}) {
  if (!element) throw new Error("Prévia da OS não encontrada");

  // A fixed-width off-screen copy keeps the PDF identical whatever the screen
  // size, and lets the preview stay collapsed on phones.
  const container = document.createElement("div");
  container.style.cssText = `
    position: fixed; top: -10000px; left: -10000px; width: ${RENDER_WIDTH_PX}px;
    background: white; z-index: -1; overflow: visible;
  `;
  const clone = buildPdfClone(element);
  container.appendChild(clone);
  document.body.appendChild(container);

  try {
    await nextFrame(300);
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import("html2canvas"),
      import("jspdf"),
    ]);

    const cloneRect = clone.getBoundingClientRect();
    const widthPx = cloneRect.width || RENDER_WIDTH_PX;
    const heightPx = clone.scrollHeight || cloneRect.height;
    const blocks = measureBlocks(clone);

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: widthPx,
      height: heightPx,
      onclone: (doc) => {
        const target = doc.querySelector(PDF_TARGET_SELECTOR);
        if (target) target.style.overflow = "visible";
      },
    });

    const layout = pdfLayout();
    const scale = canvas.width / widthPx;
    const slices = pageSlices(
      computePageBreaks(blocks, layout.pageHeightPx(widthPx), heightPx),
      heightPx
    );
    const mmPerPx = layout.viaWidth / widthPx;

    const pdf = new jsPDF("l", "mm", "a4");
    slices.forEach((slice, index) => {
      if (index > 0) pdf.addPage();
      const part = sliceCanvas(canvas, slice.start * scale, slice.end * scale);
      const image = part.toDataURL("image/png");
      const heightMm = (slice.end - slice.start) * mmPerPx;
      pdf.addImage(image, "PNG", layout.leftX, layout.contentTop, layout.viaWidth, heightMm, undefined, "FAST");
      pdf.addImage(image, "PNG", layout.rightX, layout.contentTop, layout.viaWidth, heightMm, undefined, "FAST");

      // Titles and page number go after the images, in the band above the
      // content area, so nothing is painted over them.
      pdf.setTextColor(0, 0, 0);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(12);
      pdf.text("VIA DO CLIENTE", layout.leftX, layout.titleY);
      pdf.text("VIA DA LOJA", layout.rightX, layout.titleY);
      if (slices.length > 1) {
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9);
        const label = `Página ${index + 1} de ${slices.length}`;
        pdf.text(label, layout.leftX + layout.viaWidth, layout.titleY, { align: "right" });
        pdf.text(label, layout.rightX + layout.viaWidth, layout.titleY, { align: "right" });
      }

      const middleX = layout.leftX + layout.viaWidth + layout.gap / 2;
      pdf.setDrawColor(200, 200, 200);
      pdf.setLineWidth(0.5);
      pdf.line(middleX, layout.contentTop, middleX, layout.pageHeight - layout.margin);
      pdf.setLineWidth(0.1);
    });

    const fileName = pdfFileName(orderId);
    pdf.save(fileName);
    return fileName;
  } finally {
    container.remove();
  }
}
