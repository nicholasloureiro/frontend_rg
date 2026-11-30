import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const samePlace = (url) =>
  url.pathname === window.location.pathname &&
  url.search === window.location.search &&
  url.hash === window.location.hash;

// The app uses <BrowserRouter>, which has no useBlocker (that needs a data
// router), so in-app links are caught in the capture phase, before React
// Router's <Link> handler sees the click. The browser back button can't be
// held this way; callers keep their own copy of the work for that case.
export function useLeaveGuard(active, confirmLeave) {
  const navigate = useNavigate();

  useEffect(() => {
    if (!active) return undefined;

    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || samePlace(url)) return;
      e.preventDefault();
      e.stopPropagation();
      Promise.resolve(confirmLeave()).then((ok) => {
        if (ok) navigate(url.pathname + url.search + url.hash);
      });
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, [active, confirmLeave, navigate]);
}
