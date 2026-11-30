/**
 * Horizontal bar list (design §6.4): real text for label and value, the bar
 * is decoration (aria-hidden). Optional `fundo` draws a lighter track bar of
 * the same unit behind the main one (canal: atendimentos behind fechados).
 */
export default function ListaBarras({ linhas, destaque = -1, rotuloAcao }) {
  const max = Math.max(0, ...linhas.map((l) => Math.max(Number(l.valor) || 0, Number(l.fundo) || 0)));
  const largura = (v) => (max > 0 ? `${((Number(v) || 0) / max) * 100}%` : "0%");
  return (
    <ul className="barras">
      {linhas.map((l, i) => {
        const conteudo = (
          <>
            <span className="barras__rotulo">{l.rotulo}</span>
            <span className="barras__trilho" aria-hidden="true">
              {l.fundo !== undefined && <span className="barras__fundo" style={{ width: largura(l.fundo) }} />}
              <span
                className={`barras__barra ${i === destaque ? "barras__barra--destaque" : ""} ${
                  Number(l.valor) > 0 ? "" : "barras__barra--zero"
                }`}
                style={{ width: largura(l.valor) }}
              />
            </span>
            <span className="barras__valor">{l.textoValor}</span>
          </>
        );
        return (
          <li key={`${l.rotulo}-${i}`} data-destaque={i === destaque ? "true" : undefined} title={l.dica}>
            {l.onClick ? (
              <button
                type="button"
                className="barras__linha barras__linha--clicavel"
                onClick={l.onClick}
                aria-label={`${rotuloAcao ? `${rotuloAcao} ` : ""}${l.rotulo}: ${l.textoAcessivel || ""}`.trim()}
              >
                {conteudo}
              </button>
            ) : (
              <div className="barras__linha">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
