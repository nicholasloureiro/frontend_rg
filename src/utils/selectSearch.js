// Ranking and keyboard helpers for CustomSelect. Size lists are numbers, and a
// plain "contains" filter put 14 and 40 next to 4, so "52" + Enter could pick 152.
// The best match comes first: exact label (or value), then "starts with", then
// "contains"; inside each tier the list keeps its own order (sizes ascending).

const normalize = (text) =>
  String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

const selectable = (options) => (options || []).filter((o) => o && o.value !== "");

export function rankOptions(options, term) {
  const list = selectable(options);
  const query = normalize(term);
  if (!query) return list;
  const tiers = [[], [], []];
  for (const option of list) {
    const label = normalize(option.label);
    if (label === query || normalize(option.value) === query) tiers[0].push(option);
    else if (label.startsWith(query)) tiers[1].push(option);
    else if (label.includes(query)) tiers[2].push(option);
  }
  return tiers.flat();
}

// With a search the best match is highlighted, so Enter takes it; without one,
// the current choice is, so opening and pressing Enter keeps what was there.
export function initialHighlight(ranked, term, selectedValue) {
  if (!ranked.length) return -1;
  if (normalize(term)) return 0;
  const current = ranked.findIndex((o) => o.value === selectedValue);
  return current >= 0 ? current : 0;
}

export function moveHighlight(index, delta, length) {
  if (length <= 0) return -1;
  return Math.min(length - 1, Math.max(0, index + delta));
}

// Space is left out: on a closed combobox it opens the list, like a <select>.
export function isTypeaheadKey(event) {
  if (!event || event.ctrlKey || event.metaKey || event.altKey) return false;
  return typeof event.key === "string" && event.key.length === 1 && event.key !== " ";
}
