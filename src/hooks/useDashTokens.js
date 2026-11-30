import { useEffect, useState } from 'react';

const NOMES = ['ink', 'ink-2', 'ink-3', 'grid', 'neutral', 'neutral-strong', 'accent', 'surface'];

const ler = (el) => {
  const css = getComputedStyle(el);
  return Object.fromEntries(NOMES.map((n) => [n, css.getPropertyValue(`--dash-${n}`).trim()]));
};

// Nivo draws on SVG with JS colour props, not CSS, so it needs the token values
// themselves; they are re-read when the app switches <html data-theme>.
// Takes the element itself (from a callback ref) so the tokens are read as
// soon as the chart container mounts, even after a skeleton or a table view.
export function useDashTokens(el) {
  const [tokens, setTokens] = useState(null);
  useEffect(() => {
    if (!el) return undefined;
    setTokens(ler(el));
    const obs = new MutationObserver(() => setTokens(ler(el)));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, [el]);
  return tokens;
}

export default useDashTokens;
