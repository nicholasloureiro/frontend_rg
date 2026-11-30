import { useEffect, useState } from "react";

// Typing must never wait on the network (K23): the input stays live and only
// the settled value, ~300 ms after the last key, drives the request.
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
