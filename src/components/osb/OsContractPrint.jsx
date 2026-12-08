import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import OsContractSheet from "../os/OsContractSheet";
import { VIAS } from "../../utils/osPdf";
import { SHEET_PAGE, fitSheet, sheetContentSize } from "../../utils/sheetFit";
import "./OsContractPrint.css";

// What "Imprimir" on /ordens/:id/contrato puts on paper: the same one-page
// copy as the PDF, once per via, each on its own A4 portrait sheet. It lives
// in a portal on <body> so the print CSS can hide the whole app (#root)
// instead of making it invisible, which still took up pages.
//
// On screen the copies sit off-screen at the printed width, so they can be
// measured and the font stepped down before anyone presses Imprimir.

// Only while this page is mounted: a global @page would also change how
// every other screen of the app prints.
const PAGE_RULE = `@page { size: A4 portrait; margin: ${SHEET_PAGE.margin}mm; }`;

export default function OsContractPrint(sheetProps) {
  const hostRef = useRef(null);
  const [fit, setFit] = useState({ fontPt: undefined, scale: 1 });
  const { orderId, form, items, payments, contract, refusal, brandName } = sheetProps;

  useLayoutEffect(() => {
    const sheet = hostRef.current?.querySelector("[data-os-sheet]");
    if (!sheet) return;
    const before = sheet.style.getPropertyValue("--sheet-font");
    const result = fitSheet((pt) => {
      sheet.style.setProperty("--sheet-font", `${pt}pt`);
      return sheet.getBoundingClientRect().height;
    }, sheetContentSize().heightPx);
    // React owns the inline style: put back what it set before measuring.
    if (before) sheet.style.setProperty("--sheet-font", before);
    else sheet.style.removeProperty("--sheet-font");
    setFit((prev) => (prev.fontPt === result.fontPt && prev.scale === result.scale ? prev : result));
  }, [orderId, form, items, payments, contract, refusal, brandName]);

  // `zoom` shrinks the layout box too (a transform would leave the original
  // height and push a second sheet); the width is widened by the same factor
  // so the zoomed copy still spans the page.
  const pageStyle =
    fit.scale < 1
      ? { zoom: fit.scale, width: `calc(${sheetContentSize().widthMm}mm / ${fit.scale})` }
      : undefined;

  return createPortal(
    <div ref={hostRef} className="os-print-sheets" aria-hidden="true" data-testid="contrato-impressao">
      <style>{PAGE_RULE}</style>
      {VIAS.map((via) => (
        <div key={via} className="os-print-sheets__page" style={pageStyle}>
          <OsContractSheet {...sheetProps} via={via} fontPt={fit.fontPt} />
        </div>
      ))}
    </div>,
    document.body
  );
}
