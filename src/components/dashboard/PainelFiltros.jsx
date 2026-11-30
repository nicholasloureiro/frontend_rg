import { rotuloCategoria } from "./lib/nomes";
import { CAMPOS } from "./lib/filtros";

export default function PainelFiltros({ id, filtros, opcoes, onChange, onLimpar, onFechar }) {
  return (
    <div
      id={id}
      className="filtros__painel"
      role="group"
      aria-label="Filtros do painel"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onFechar();
        }
      }}
    >
      {CAMPOS.map(([chave, rotulo, grupo]) => {
        const ops = opcoes[grupo];
        const atual = filtros[chave] || "";
        // Keep a value from the URL selectable even if it is not offered today.
        const comAtual = atual && !ops.some((o) => o.valor === atual) ? [...ops, { valor: atual, rotulo: rotuloCategoria(atual) }] : ops;
        return (
          <label key={chave} className="filtros__campo">
            {rotulo}
            <select value={atual} onChange={(e) => onChange({ [chave]: e.target.value || null })}>
              <option value="">Todos</option>
              {comAtual.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>
        );
      })}
      <div className="filtros__painel-acoes">
        <button type="button" className="dash-link" onClick={onLimpar}>
          Limpar filtros
        </button>
        <button type="button" className="dash-link" onClick={onFechar}>
          Fechar
        </button>
      </div>
    </div>
  );
}
