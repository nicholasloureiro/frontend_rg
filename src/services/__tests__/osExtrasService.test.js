import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "../api";
import {
  getRefusalReasons,
  getCancelPreview,
  getReasons,
  searchOrders,
  searchEvents,
  getClientVouchers,
  getCurrentContract,
} from "../osExtrasService";
import { buscarOrdensServico } from "../orderSearchService";
import { listClientVouchers } from "../voucherService";
import { getCurrentContract as contractServiceCurrent } from "../contractService";

vi.mock("../api", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

beforeEach(() => vi.mocked(api.get).mockReset());

describe("osExtrasService", () => {
  it("getReasons keeps only active reasons", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ id: 1, is_active: true }, { id: 2, is_active: false }, { id: 3 }] });
    expect((await getReasons("RECUSA")).map((r) => r.id)).toEqual([1, 3]);
    expect(api.get).toHaveBeenCalledWith("/api/v1/service-orders/reasons/", { params: { kind: "RECUSA" } });
  });

  it("refusal reasons fall back to the legacy endpoint when reasons/ is missing", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({ data: [{ id: 9, name: "PREÇO" }] });
    expect(await getRefusalReasons()).toEqual([{ id: 9, name: "PREÇO" }]);
    expect(api.get).toHaveBeenLastCalledWith("/api/v1/service-orders/refusal-reasons/");
  });

  it("cancel-preview missing → null, other errors propagate", async () => {
    vi.mocked(api.get).mockRejectedValueOnce({ response: { status: 404 } });
    expect(await getCancelPreview(3)).toBeNull();
    vi.mocked(api.get).mockRejectedValueOnce({ response: { status: 500 } });
    await expect(getCancelPreview(3)).rejects.toEqual({ response: { status: 500 } });
  });

  it("searchOrders reuses the global search endpoint and keeps the total count", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { results: [{ id: 7 }], count: 31 } });
    expect(await searchOrders("ana", { pageSize: 10 })).toEqual({ results: [{ id: 7 }], count: 31 });
    expect(api.get).toHaveBeenCalledWith("/api/v1/service-orders/search/", {
      params: { q: "ana", page: 1, page_size: 10 },
      signal: undefined,
    });
    // The older caller still gets a plain list from the same request shape.
    expect(await buscarOrdensServico("ana")).toEqual([{ id: 7 }]);
  });

  it("searchEvents goes through eventService.buscarEventos", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ id: 2 }] });
    expect(await searchEvents("baile", { includeFinalized: true })).toEqual([{ id: 2 }]);
    expect(api.get).toHaveBeenCalledWith("/api/v1/events/search/", {
      params: { q: "baile", limit: 20, include_finalized: "true" },
      signal: undefined,
    });
  });

  it("searchEvents falls back to the open-events list when events/search/ is missing", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({ data: { events: [{ id: 4 }] } });
    expect(await searchEvents("baile")).toEqual([{ id: 4 }]);
    expect(api.get).toHaveBeenLastCalledWith("/api/v1/events/list-with-status/?page_size=20&search=baile", {
      signal: undefined,
    });
  });

  it("searchEvents propagates errors other than a missing route", async () => {
    vi.mocked(api.get).mockRejectedValueOnce({ response: { status: 500 } });
    await expect(searchEvents("baile")).rejects.toEqual({ response: { status: 500 } });
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("vouchers and the current contract come from their own services", async () => {
    expect(getClientVouchers).toBe(listClientVouchers);
    expect(getCurrentContract).toBe(contractServiceCurrent);
    vi.mocked(api.get).mockResolvedValue({ data: { results: [{ id: 5 }] } });
    expect(await listClientVouchers(9)).toEqual([{ id: 5 }]);
    expect(api.get).toHaveBeenCalledWith("/api/v1/vouchers/client/9/");
  });
});
