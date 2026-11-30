import BarraFiltros from "./BarraFiltros";
import EstadoErro from "./EstadoErro";
import KpiRecebido from "./KpiRecebido";
import KpiVendido from "./KpiVendido";
import KpiAtendimentos from "./KpiAtendimentos";
import KpiTicketMedio from "./KpiTicketMedio";

/**
 * Zone 2: everything here follows the filters. Self-contained so it can be
 * promoted to its own tab later without a redesign.
 */
export default function ZonaResultados({
  data,
  estado,
  filtros,
  hoje,
  alterar,
  erro,
  erroComDados,
  atualizadoEm,
  onTentar,
  mostrarFinanceiro,
}) {
  const kpiProps = { kpis: data?.kpis, comparativo: data?.comparativo, filtros, estado };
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
          <KpiRecebido {...kpiProps} hoje={hoje} mostrarFinanceiro={mostrarFinanceiro} />
          {/* One card on a phone, three cards from 620 px up (CSS display: contents). */}
          <div className="kpi-grupo">
            <KpiVendido {...kpiProps} />
            <KpiAtendimentos {...kpiProps} />
            <KpiTicketMedio {...kpiProps} />
          </div>
        </div>
      )}
    </section>
  );
}
