import { useCallback, useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "./useDebouncedValue";
import { normalizeSearchTerm, shouldSearch } from "../utils/orderSearch";
import { searchOrders } from "../services/osExtrasService";

const isAbort = (error) =>
  error?.name === "CanceledError" || error?.name === "AbortError" || error?.code === "ERR_CANCELED";

// Global OS search. Each new term aborts the request in flight, and a late
// answer for an old term is dropped by comparing request ids, so the list
// never flips back to stale results. Previous results stay on screen while
// the next ones load (the input is never disabled — K23).
export function useOrderSearch(query, { debounceMs = 350, search = searchOrders, pageSize = 10 } = {}) {
  const debounced = useDebouncedValue(query, debounceMs);
  const [state, setState] = useState({ status: "idle", results: [], count: 0, term: "" });
  const requestId = useRef(0);
  const controller = useRef(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const term = normalizeSearchTerm(debounced);
    controller.current?.abort();
    if (!shouldSearch(term)) {
      requestId.current += 1;
      setState({ status: term ? "short" : "idle", results: [], count: 0, term });
      return undefined;
    }
    const id = ++requestId.current;
    const ctrl = new AbortController();
    controller.current = ctrl;
    setState((s) => ({ ...s, status: "loading" }));
    search(term, { signal: ctrl.signal, pageSize })
      .then(({ results, count }) => {
        if (id !== requestId.current) return;
        setState({ status: "ok", results, count, term });
      })
      .catch((error) => {
        if (id !== requestId.current || isAbort(error)) return;
        setState((s) => ({ ...s, status: "error", term }));
      });
    return () => ctrl.abort();
  }, [debounced, search, pageSize, retryTick]);

  const retry = useCallback(() => setRetryTick((n) => n + 1), []);
  // Typing ahead of the debounce counts as pending, so "no results" does not
  // flash for a term that has not been searched yet.
  const pending = normalizeSearchTerm(query) !== normalizeSearchTerm(debounced) && shouldSearch(query);
  return { ...state, pending, retry };
}
