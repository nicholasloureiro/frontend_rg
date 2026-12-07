import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api";
import { serviceOrderService } from "../serviceOrderService";

vi.mock("../api", () => ({ default: { get: vi.fn() } }));

beforeEach(() => vi.mocked(api.get).mockReset().mockResolvedValue({ data: { results: [] } }));

const sentQuery = () => new URL(vi.mocked(api.get).mock.calls[0][0], "http://x").searchParams;

describe("searchServiceOrders (lista V2)", () => {
  it("manda o período como start_date e end_date", async () => {
    await serviceOrderService.searchServiceOrders("PENDENTE", {
      start_date: "2026-11-01",
      end_date: "2026-11-30",
      ordering: "-order_date",
    });
    const q = sentQuery();
    expect(q.get("start_date")).toBe("2026-11-01");
    expect(q.get("end_date")).toBe("2026-11-30");
    expect(q.get("ordering")).toBe("-order_date");
    expect(q.has("initial_date")).toBe(false);
  });
});
