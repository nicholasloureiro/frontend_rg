import { useRef } from "react";

/**
 * Pills that behave as one radiogroup: Tab enters on the selected pill,
 * arrows move and select (WAI-ARIA radio pattern).
 */
export default function GrupoRadio({ rotulo, opcoes, valor, onChange, className = "" }) {
  const refs = useRef([]);
  const atual = Math.max(0, opcoes.findIndex((o) => o.valor === valor));

  const mover = (e, i) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const prox = (i + passo + opcoes.length) % opcoes.length;
    onChange(opcoes[prox].valor);
    refs.current[prox]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={rotulo} className={`dash-pilulas ${className}`}>
      {opcoes.map((o, i) => {
        const marcado = o.valor === valor;
        return (
          <button
            key={o.valor}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={marcado}
            aria-label={o.rotuloAcessivel}
            tabIndex={i === atual ? 0 : -1}
            className="dash-pilula"
            onClick={() => onChange(o.valor)}
            onKeyDown={(e) => mover(e, i)}
          >
            {o.rotulo}
            {o.conta !== undefined && <span className="dash-pilula__conta">{o.conta}</span>}
          </button>
        );
      })}
    </div>
  );
}
