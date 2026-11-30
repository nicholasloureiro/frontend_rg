// The API sends decimals as "150.00" while inputs and labels use pt-BR
// ("R$ 1.234,56"); a single parser for both avoids the old
// `replace(/\D/g, "") / 100` trick that turned "150" into 1,50.
export function toNumber(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  let s = String(value).replace(/R\$/gi, "").replace(/\s/g, "");
  if (s === "") return 0;

  if (s.includes(",")) {
    // Comma present → pt-BR: dots are thousand separators.
    s = s.replace(/\./g, "").replace(",", ".");
  } else if ((s.match(/\./g) || []).length > 1) {
    // "1.234.567" can only be thousands; a single dot stays decimal ("150.00").
    s = s.replace(/\./g, "");
  }

  s = s.replace(/[^\d.-]/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}
