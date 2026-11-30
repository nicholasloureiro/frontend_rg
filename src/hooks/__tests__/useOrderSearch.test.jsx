import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDebouncedValue } from "../useDebouncedValue";
import { useOrderSearch } from "../useOrderSearch";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("useDebouncedValue", () => {
  it("updates only after the delay of quiet", () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 350), { initialProps: { v: "a" } });
    rerender({ v: "ab" });
    act(() => vi.advanceTimersByTime(349));
    expect(result.current).toBe("a");
    rerender({ v: "abc" });
    act(() => vi.advanceTimersByTime(349));
    expect(result.current).toBe("a");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("abc");
  });
});

describe("useOrderSearch", () => {
  it("waits 350 ms and the minimum length before calling the API", async () => {
    const search = vi.fn().mockResolvedValue({ results: [{ id: 1 }], count: 1 });
    const { result, rerender } = renderHook(({ q }) => useOrderSearch(q, { search }), { initialProps: { q: "si" } });
    act(() => vi.advanceTimersByTime(400));
    expect(search).not.toHaveBeenCalled();
    expect(result.current.status).toBe("short");

    rerender({ q: "silva" });
    act(() => vi.advanceTimersByTime(349));
    expect(search).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1));
    expect(search).toHaveBeenCalledWith("silva", expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(result.current.status).toBe("ok");
    expect(result.current.results).toEqual([{ id: 1 }]);
  });

  it("aborts the previous request and ignores its late answer", async () => {
    const first = deferred();
    const second = deferred();
    const signals = [];
    const search = vi.fn((q, { signal }) => {
      signals.push(signal);
      return q === "silva" ? first.promise : second.promise;
    });
    const { result, rerender } = renderHook(({ q }) => useOrderSearch(q, { search }), { initialProps: { q: "silva" } });
    await act(async () => vi.advanceTimersByTime(350));
    rerender({ q: "souza" });
    await act(async () => vi.advanceTimersByTime(350));
    expect(signals[0].aborted).toBe(true);
    expect(result.current.status).toBe("loading");

    await act(async () => second.resolve({ results: [{ id: 2, name: "souza" }], count: 1 }));
    await act(async () => first.resolve({ results: [{ id: 1, name: "silva" }], count: 1 }));
    expect(result.current.results).toEqual([{ id: 2, name: "souza" }]);
    expect(result.current.term).toBe("souza");
  });

  it("keeps the previous results while loading and reports errors (not aborts)", async () => {
    const next = deferred();
    const search = vi
      .fn()
      .mockResolvedValueOnce({ results: [{ id: 1 }], count: 1 })
      .mockReturnValueOnce(next.promise);
    const { result, rerender } = renderHook(({ q }) => useOrderSearch(q, { search }), { initialProps: { q: "12" } });
    await act(async () => vi.advanceTimersByTime(350));
    rerender({ q: "123" });
    await act(async () => vi.advanceTimersByTime(350));
    expect(result.current.status).toBe("loading");
    expect(result.current.results).toEqual([{ id: 1 }]);
    await act(async () => next.reject({ response: { status: 500 } }));
    expect(result.current.status).toBe("error");
  });
});
