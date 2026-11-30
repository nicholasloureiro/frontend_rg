const PALAVRA = { acima: "acima", abaixo: "abaixo", igual: "sem variação" };

/**
 * Comparison line. Deltas are never coloured: the glyph and the words carry
 * the direction, so red stays reserved for "em atraso".
 * Renders nothing when the API sent no comparison (never a made-up number).
 */
export default function Delta({ delta, rotulo, className = "kpi__comparacao" }) {
  if (!delta) return null;
  if (delta.semBase) return <p className={className}>sem base de comparação</p>;
  const numero = delta.texto.replace(/^[▲▼=]\s*/, "");
  const legivel = `${numero} ${PALAVRA[delta.direcao]}${rotulo ? `, ${rotulo.replace(/^vs /, "comparado com ")}` : ""}`;
  return (
    <p className={className}>
      {/* Real hidden text, not aria-label: a name on a role-less span is
          dropped by NVDA/VoiceOver, losing "acima"/"abaixo". */}
      <span className="visually-hidden">{legivel}</span>
      <span aria-hidden="true">
        {delta.texto}
        {rotulo ? ` ${rotulo}` : ""}
      </span>
    </p>
  );
}
