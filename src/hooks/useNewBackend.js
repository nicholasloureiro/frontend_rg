import { useEffect, useState } from "react";
import { supportsOrderSearch } from "../services/backendCapabilities";

// The release that adds service-orders/search/ also adds cancel/, the
// CANCELADA phase and the reasons endpoints, so one probe answers for all of
// them. null while the probe runs; screens keep the old controls until true.
export function useNewBackend() {
  const [ok, setOk] = useState(null);
  useEffect(() => {
    let alive = true;
    supportsOrderSearch().then((value) => {
      if (alive) setOk(value);
    });
    return () => {
      alive = false;
    };
  }, []);
  return ok;
}
