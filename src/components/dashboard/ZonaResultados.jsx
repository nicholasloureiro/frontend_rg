import BarraFiltros from "./BarraFiltros";
import EstadoErro from "./EstadoErro";

/**
 * Zone 2: everything here follows the filters. Self-contained so it can be
 * promoted to its own tab later without a redesign.
 */
export default function ZonaResultados({ data, estado, filtros, hoje, alterar, erro, erroComDados, atualizadoEm, onTentar }) {
  return (
    <section className="dash__zona" aria-labelledby="zona-resultados">
      <h2 id="zona-resultados" className="dash__zona-titulo">
        Resultados
      </h2>
      <BarraFiltros
        filtros={filtros}
        hoje={hoje}
        disponiveis={data?.filtros_disponiveis}
        alterar={alterar}
        atualizando={estado === "atualizando" || estado === "carregando"}
      />
      {erroComDados && (
        <EstadoErro
          alerta
          mensagem={`Não foi possível atualizar. Mostrando dados das ${atualizadoEm}.`}
          onTentar={onTentar}
        />
      )}
      {erro ? (
        <EstadoErro mensagem="Não foi possível carregar o painel." onTentar={onTentar} />
      ) : (
        <div className="dash__grade">
        </div>
      )}
    </section>
  );
}
