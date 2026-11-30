import { describe, it, expect } from "vitest";
import { toLocalIsoDate, parseLocalDate } from "../dateTime";

describe("toLocalIsoDate", () => {
  it("formats the picker's local date without shifting to UTC", () => {
    expect(toLocalIsoDate(new Date(2026, 10, 30, 23, 30))).toBe("2026-11-30");
    expect(toLocalIsoDate(parseLocalDate("2026-01-05"))).toBe("2026-01-05");
  });

  it("returns an empty string for missing or invalid dates", () => {
    expect(toLocalIsoDate(null)).toBe("");
    expect(toLocalIsoDate(new Date("x"))).toBe("");
  });
});
