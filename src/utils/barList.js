// Bar-list rules from dashboard-design.md §6.3–6.4, so charts outside the
// dashboard read the same way: max 6 rows with the tail folded into
// "Outros", the widest bar = 100%, and at most one accented row — the unique
// leader, which is what the card's title names.
const PARTICLES = new Set(["de", "da", "do", "das", "dos", "e"]);
const MAX_ROWS = 6;

const titleCase = (w) => w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1).toLocaleLowerCase("pt-BR");

export function shortName(full) {
  const words = String(full || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return titleCase(words[0]);
  const rest = words.slice(1).filter((w) => !PARTICLES.has(w.toLowerCase()));
  const last = rest[rest.length - 1];
  return last ? `${titleCase(words[0])} ${last.charAt(0).toUpperCase()}.` : titleCase(words[0]);
}

export function prepareBarList(rows, { keepOrder = false, max = MAX_ROWS } = {}) {
  // A row without a number is "indisponível", not zero: drawing 0 would claim
  // a fact the server never sent. Missing rows sit out of the scale and lead.
  const clean = (rows || []).map((r) => {
    const n = r.value === null || r.value === undefined || r.value === "" ? NaN : Number(r.value);
    return Number.isFinite(n) ? { ...r, value: n, missing: false } : { ...r, value: null, missing: true };
  });
  if (clean.length === 0) return [];
  let list = keepOrder ? clean : [...clean].sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  if (!keepOrder && list.length > max) {
    const head = list.slice(0, max - 1);
    const tail = list.slice(max - 1);
    list = [
      ...head,
      { label: `Outros (${tail.length} itens)`, value: tail.reduce((s, r) => s + (r.value ?? 0), 0), isOther: true, missing: false },
    ];
  }
  const top = Math.max(0, ...list.map((r) => r.value ?? 0));
  const leaders = list.filter((r) => !r.isOther && !r.missing && r.value === top && top > 0);
  return list.map((r) => ({
    ...r,
    pct: top > 0 && !r.missing ? Math.round((r.value / top) * 100) : 0,
    accent: leaders.length === 1 && leaders[0] === r,
  }));
}
