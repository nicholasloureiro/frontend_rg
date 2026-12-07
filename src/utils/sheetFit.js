// The shop asked for the contract on a single sheet: each copy (via do
// cliente, via da loja) must fit one A4 portrait page. The font steps down
// until the rendered copy fits; past the smallest size that is still
// comfortable to read, the whole copy is scaled instead, because a clause
// spilling onto a second sheet is what the shop wanted to end.
//
// Measuring is the caller's job (the PDF measures an off-screen copy, the
// print page measures its hidden sheets); this module only decides.

export const SHEET_FONT_STEPS = Object.freeze([9, 8.5, 8, 7.5]);

// Millimetres of A4 portrait; 8 mm keeps the content clear of what most
// printers cannot reach without wasting the space the clauses need.
export const SHEET_PAGE = Object.freeze({ width: 210, height: 297, margin: 8 });

// CSS px are 1/96 in. Rendering the copy at its real width in px makes 9pt in
// the browser come out as 9pt on paper, so the font steps mean what they say.
export const PX_PER_MM = 96 / 25.4;
export const mmToPx = (mm) => mm * PX_PER_MM;

// Printable box of one copy. `bandMm` is room reserved above the copy (the PDF
// draws "VIA DO CLIENTE" there).
export function sheetContentSize({ bandMm = 0, page = SHEET_PAGE } = {}) {
  const widthMm = page.width - 2 * page.margin;
  const heightMm = page.height - 2 * page.margin - bandMm;
  return { widthMm, heightMm, widthPx: mmToPx(widthMm), heightPx: mmToPx(heightMm) };
}

// `heights[i]` is the copy's height measured at `steps[i]`. Measuring stops at
// the first size that fits, so the list may be shorter than the steps. A
// height that could not be measured (0, NaN) is taken as fitting: shrinking
// on a bad measure would print tiny text for no reason.
export function chooseSheetFit(heights, available, steps = SHEET_FONT_STEPS) {
  const list = Array.isArray(heights) ? heights : [];
  if (!(available > 0) || list.length === 0) return { fontPt: steps[0], scale: 1 };
  for (let i = 0; i < list.length && i < steps.length; i += 1) {
    if (!(list[i] > available)) return { fontPt: steps[i], scale: 1 };
  }
  const last = Math.min(list.length, steps.length) - 1;
  return { fontPt: steps[last], scale: available / list[last] };
}

// Measures one size at a time, smallest last, and stops at the first fit.
export function fitSheet(measureAt, available, steps = SHEET_FONT_STEPS) {
  const heights = [];
  for (const pt of steps) {
    const height = measureAt(pt);
    heights.push(height);
    if (!(height > available)) break;
  }
  return chooseSheetFit(heights, available, steps);
}
