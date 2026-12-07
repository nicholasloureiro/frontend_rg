// The store runs on São Paulo time. `new Date("2026-12-05")` is parsed as UTC
// midnight, which is the previous evening in Brazil, so every date-only value
// from the API goes through parseLocalDate instead.
const TIMEZONE = "America/Sao_Paulo";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DASH = "—";

const pad = (n) => String(n).padStart(2, "0");

export function parseLocalDate(value) {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  }
  const str = String(value);
  // An instant with an explicit offset ("…T01:00:00Z") belongs to the store's
  // calendar day, which may differ from the UTC date written in the string.
  if (/T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(str)) {
    const instant = new Date(str);
    if (!Number.isNaN(instant.getTime())) return parseLocalDate(todaySaoPaulo(instant));
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  // Rejects "2026-13-40", which Date would silently roll over.
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    return null;
  }
  return date;
}

export function formatDateBR(value) {
  const date = parseLocalDate(value);
  if (!date) return DASH;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatTimeBR(value) {
  if (value === null || value === undefined || value === "") return DASH;
  const s = String(value);
  const plain = /^(\d{1,2}):(\d{2})/.exec(s);
  if (plain) return `${pad(plain[1])}:${plain[2]}`;
  if (s.includes("T")) {
    const date = new Date(s);
    if (Number.isNaN(date.getTime())) return DASH;
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date);
  }
  return DASH;
}

export function todaySaoPaulo(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const toIsoDay = (value) => {
  const date = parseLocalDate(value);
  if (!date) return null;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export function isBeforeToday(value, now = new Date()) {
  const day = toIsoDay(value);
  if (!day) return false;
  return day < todaySaoPaulo(now);
}

// Whole São Paulo calendar days from `value` to today (yesterday = 1, a future
// date is negative). Counted on UTC midnights so a DST change in between never
// turns a day into 23 hours and rounds it away.
export function daysSince(value, now = new Date()) {
  const day = toIsoDay(value);
  if (!day) return null;
  const utc = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(todaySaoPaulo(now)) - utc(day)) / 86400000);
}

export function formatMonthLabel(value) {
  const match = /^(\d{4})-(\d{2})/.exec(String(value ?? ""));
  if (!match) return "";
  const month = Number(match[2]);
  if (month < 1 || month > 12) return "";
  return `${MESES[month - 1]}/${match[1].slice(2)}`;
}

// The date pickers hand back a local Date; toISOString() would shift it to
// UTC, so the YYYY-MM-DD sent to the API is built from local fields.
export function toLocalIsoDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
