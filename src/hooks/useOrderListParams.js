import { useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { parseOrderListParams, serializeOrderListParams } from "../utils/orderListParams";

// Tab and page changes are places the attendant may want to go Back to, so
// they push a history entry; typing filters only replaces the current one.
export function useOrderListParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.toString();
  const params = useMemo(() => parseOrderListParams(raw), [raw]);
  const key = serializeOrderListParams(params);

  // setSearchParams changes identity with every URL; callers keep one function.
  const setRef = useRef(setSearchParams);
  setRef.current = setSearchParams;
  const setParams = useCallback((next, { replace = true } = {}) => {
    setRef.current(serializeOrderListParams(next), { replace });
  }, []);

  return { params, key, setParams };
}
