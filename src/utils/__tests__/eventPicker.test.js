import { describe, it, expect } from "vitest";
import { sortEventsUpcomingFirst, isPastEvent, eventLabel } from "../eventPicker";

const NOW = new Date("2026-11-30T15:00:00-03:00");

describe("eventPicker helpers", () => {
  it("upcoming first (soonest first), then past (most recent first), undated last", () => {
    const events = [
      { id: 1, event_date: "2026-10-01" },
      { id: 2, event_date: "2027-01-10" },
      { id: 3, event_date: null },
      { id: 4, event_date: "2026-11-30" },
      { id: 5, event_date: "2026-11-15" },
    ];
    expect(sortEventsUpcomingFirst(events, NOW).map((e) => e.id)).toEqual([4, 2, 5, 1, 3]);
  });

  it("past = before today in São Paulo", () => {
    expect(isPastEvent({ event_date: "2026-11-29" }, NOW)).toBe(true);
    expect(isPastEvent({ event_date: "2026-11-30" }, NOW)).toBe(false);
    expect(isPastEvent({ event_date: null }, NOW)).toBe(false);
  });

  it("label with date", () => {
    expect(eventLabel({ name: "formatura ufu", event_date: "2026-12-12" })).toBe("Formatura Ufu · 12/12/2026");
    expect(eventLabel({ name: "Sem data" })).toBe("Sem Data");
  });
});
