// The shop takes rentals back on Monday: whatever the event day, the return is
// the first Monday strictly after it (Saturday → +2, Sunday → +1, Monday → +7).
// Dates are calendar days ("YYYY-MM-DD"), so the arithmetic runs in UTC and no
// browser time zone can shift the result by one day.
export function nextMondayAfter(eventDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(eventDate ?? ""));
  if (!match) return "";
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  // Date.UTC rolls 31/02 into March; such a date was never a real event day.
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  const weekday = date.getUTCDay(); // 0 = domingo, 1 = segunda
  const daysAhead = ((8 - weekday) % 7) || 7;
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

// The suggestion follows the event date until the attendant picks a return day
// by hand (or the OS was loaded with one): then their choice is kept. An empty
// return is always filled, because the field is required for a rental.
// Returns the new value, or null when nothing should change.
export function suggestReturnDate({ eventDate, current, touched, isVenda }) {
  if (isVenda) return null;
  const suggestion = nextMondayAfter(eventDate);
  if (!suggestion) return null;
  if (touched && current) return null;
  return suggestion === current ? null : suggestion;
}
