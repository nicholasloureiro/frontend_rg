import { useEffect, useState } from "react";

// The value only follows after `delay` ms without changes, so a request runs
// once the attendant pauses typing instead of on every key.
export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
