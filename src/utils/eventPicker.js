import { isBeforeToday, todaySaoPaulo, parseLocalDate, formatDateBR } from "./dateTime";
import { capitalizeText } from "./capitalizeText";

const iso = (value) => {
  const d = parseLocalDate(value);
  if (!d) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const isPastEvent = (event, now = new Date()) => Boolean(event?.event_date) && isBeforeToday(event.event_date, now);

// Attendants link new orders to upcoming events; past ones are still
// reachable (late paperwork) but sink below them.
export function sortEventsUpcomingFirst(events, now = new Date()) {
  const today = todaySaoPaulo(now);
  const rank = (e) => {
    const day = iso(e.event_date);
    if (!day) return [2, ""];
    return day >= today ? [0, day] : [1, day];
  };
  return [...events].sort((a, b) => {
    const [ga, da] = rank(a);
    const [gb, db] = rank(b);
    if (ga !== gb) return ga - gb;
    if (ga === 0) return da.localeCompare(db);
    return db.localeCompare(da);
  });
}

export function eventLabel(event) {
  if (!event) return "";
  const name = capitalizeText(event.name || "Evento sem nome");
  return event.event_date ? `${name} · ${formatDateBR(event.event_date)}` : name;
}
