// The API sends decimals as "150.00" while inputs and labels use pt-BR
// ("R$ 1.234,56"); a single parser for both avoids the old
// `replace(/\D/g, "") / 100` trick that turned "150" into 1,50.
export function toNumber(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  let s = String(value).replace(/R\$/gi, "").replace(/\s/g, "");
  if (s === "") return 0;

  const lastDot = s.lastIndexOf(".");
  const lastComma = s.lastIndexOf(",");
  if (lastDot !== -1 && lastComma !== -1) {
    // Both separators: whichever comes last is the decimal one.
    s = lastComma > lastDot
      ? s.replace(/\./g, "").replace(",", ".")
      : s.replace(/,/g, "");
  } else if (lastComma !== -1) {
    s = s.replace(",", ".");
  } else if ((s.match(/\./g) || []).length > 1 || /^-?\d{1,3}\.\d{3}$/.test(s)) {
    // "1.234.567" and "R$ 1.500" can only be thousands (money never has three
    // decimals); otherwise a single dot is the API's decimal ("150.00").
    s = s.replace(/\./g, "");
  }

  s = s.replace(/[^\d.-]/g, "");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}
