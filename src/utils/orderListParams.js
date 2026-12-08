import { parseLocalDate } from "./dateTime";
import { TABS } from "./orderPhase";

// The OS list keeps tab, page and filters in the URL so "Voltar à lista",
// the browser's Back and F5 return to the same place. See
// docs/adr/0006-order-list-state-in-url.md.

export const PAGE_SIZES = [20, 50, 100];

// "Mais recentes" used to mean the highest OS number, which put an OS keyed
// in late for an old attendance on top. The store reads recency by the
// attendance date, so that is the default; the number order stays available
// (and "-id" from saved URLs and bookmarks keeps working under its new name).
export const ORDERING_OPTIONS = [
  { value: "-order_date", label: "Atendimento mais recente" },
  { value: "order_date", label: "Atendimento mais antigo" },
  { value: "-id", label: "Nº da OS maior" },
  { value: "id", label: "Nº da OS menor" },
  { value: "-total_value", label: "Maior valor" },
  { value: "total_value", label: "Menor valor" },
  { value: "renter__name", label: "Cliente A–Z" },
  { value: "-renter__name", label: "Cliente Z–A" },
  { value: "retirada_date", label: "Retirada mais próxima" },
  { value: "-retirada_date", label: "Retirada mais distante" },
  { value: "devolucao_date", label: "Devolução mais próxima" },
  { value: "-devolucao_date", label: "Devolução mais distante" },
];

export const DEFAULT_PARAMS = Object.freeze({
  aba: "PENDENTE",
  pagina: 1,
  tam: 20,
  busca: "",
  ordem: "-order_date",
  data: null,
  de: null,
  ate: null,
  // One OS shown as a card in its tab (global search, dashboard): the
  // attendant sees where it is and picks the action there.
  os: null,
});

// Fixed key order: the same screen always produces the same URL, which is
// also the key of the saved scroll position.
const KEYS = ["aba", "os", "pagina", "tam", "busca", "ordem", "data", "de", "ate"];

const isIsoDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && parseLocalDate(value) !== null;

const VALIDATE = {
  aba: (v) => (TABS.some((t) => t.key === v) ? v : undefined),
  pagina: (v) => (/^\d+$/.test(v) && Number(v) > 0 ? Number(v) : undefined),
  os: (v) => (/^\d+$/.test(v) && Number(v) > 0 ? Number(v) : undefined),
  tam: (v) => (PAGE_SIZES.includes(Number(v)) && /^\d+$/.test(v) ? Number(v) : undefined),
  busca: (v) => (v.trim() ? v.trim() : undefined),
  ordem: (v) => (ORDERING_OPTIONS.some((o) => o.value === v) ? v : undefined),
  data: (v) => (isIsoDay(v) ? v : undefined),
  de: (v) => (isIsoDay(v) ? v : undefined),
  ate: (v) => (isIsoDay(v) ? v : undefined),
};

export function parseOrderListParams(input) {
  const search = input instanceof URLSearchParams ? input : new URLSearchParams(String(input ?? ""));
  const out = { ...DEFAULT_PARAMS };
  for (const key of KEYS) {
    const raw = search.get(key);
    if (raw === null) continue;
    const value = VALIDATE[key](raw);
    if (value !== undefined) out[key] = value;
  }
  return out;
}

export function serializeOrderListParams(params) {
  const p = { ...DEFAULT_PARAMS, ...params };
  const out = new URLSearchParams();
  for (const key of KEYS) {
    let value = p[key];
    if (key === "busca") value = String(value ?? "").trim();
    if (value === null || value === undefined || value === "" || value === DEFAULT_PARAMS[key]) continue;
    out.set(key, String(value));
  }
  return out.toString();
}

// Phones are stored as bare digits ("5534900000101"), so "(34) 90000-0101"
// or a pasted CPF found nothing; anything that is only digits and phone/CPF
// punctuation is sent as digits. "#12" becomes the OS number.
export function normalizeSearch(text) {
  const s = String(text ?? "").trim();
  if (/\d/.test(s) && /^[\d\s().+\-#/]+$/.test(s)) return s.replace(/\D/g, "");
  return s;
}

export function toApiFilters(params) {
  const p = { ...DEFAULT_PARAMS, ...params };
  // A search, date or period left over from before would hide the very OS
  // the attendant came to see.
  if (p.os) return { page: 1, page_size: p.tam, ordering: p.ordem, id: p.os };
  const filters = { page: p.pagina, page_size: p.tam, ordering: p.ordem };
  const search = normalizeSearch(p.busca);
  if (search) filters.search = search;
  if (p.data) filters.filter_date = p.data;
  // The V2 list reads start_date; initial_date was silently ignored, so the
  // "Período" filter never filtered.
  if (p.de) filters.start_date = p.de;
  if (p.ate) filters.end_date = p.ate;
  return filters;
}

// The per-phase date ("Data de Produção", "Data de Retirada"…) means
// something else in another tab; search, period and ordering carry over.
// Both also leave the single-OS view: another tab or filter means the list.
export const withTab = (params, aba) => ({ ...params, aba, pagina: 1, data: null, os: null });

export const withFilters = (params, patch) => ({ ...params, ...patch, pagina: 1, os: null });

// The tab where an OS lives, showing only it. Page size and ordering are the
// attendant's preferences and stay; everything else would be about the
// previous list, so "Ver a aba inteira" lands on the plain tab.
export const withFocus = (params, aba, id) => ({
  ...DEFAULT_PARAMS,
  tam: params?.tam ?? DEFAULT_PARAMS.tam,
  ordem: params?.ordem ?? DEFAULT_PARAMS.ordem,
  aba,
  os: id,
});

export const orderFocusPath = (aba, id) => `/ordens?${serializeOrderListParams({ aba, os: id })}`;

// The OS page sends the attendant back to `/ordens` + this; anything that is
// not a plain query string is ignored so it can never become another URL.
export const safeReturnSearch = (from) =>
  typeof from === "string" && from.startsWith("?") ? from : "";

export const scrollKey = (search) => `ordens-scroll:${String(search ?? "").replace(/^\?/, "")}`;
