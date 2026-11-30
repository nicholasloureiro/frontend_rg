import { useEffect, useState } from 'react';

const NOMES = ['ink', 'ink-2', 'ink-3', 'grid', 'neutral', 'neutral-strong', 'accent', 'surface'];

const ler = (el) => {
  const css = getComputedStyle(el);
  return Object.fromEntries(NOMES.map((n) => [n, css.getPropertyValue(`--dash-${n}`).trim()]));
};

// Nivo draws on SVG with JS colour props, not CSS, so it needs the token values
// themselves; they are re-read when the app switches <html data-theme>.
export function useDashTokens(ref) {
  const [tokens, setTokens] = useState(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setTokens(ler(el));
    const obs = new MutationObserver(() => setTokens(ler(el)));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, [ref]);
  return tokens;
}

export default useDashTokens;
