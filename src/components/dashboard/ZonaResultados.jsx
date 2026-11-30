import BarraFiltros from "./BarraFiltros";
import EstadoErro from "./EstadoErro";
import KpiRecebido from "./KpiRecebido";
import KpiVendido from "./KpiVendido";
import KpiAtendimentos from "./KpiAtendimentos";
import KpiTicketMedio from "./KpiTicketMedio";
import TendenciaDiaria from "./TendenciaDiaria";
import TabelaAtendentes from "./TabelaAtendentes";
import AluguelVenda from "./AluguelVenda";
import MotivosNaoFechamento from "./MotivosNaoFechamento";
import MotivosCancelamento from "./MotivosCancelamento";
import CanalOrigem from "./CanalOrigem";
import TipoCliente from "./TipoCliente";
import { descreverSelecao, mesmaSelecao } from "./lib/filtros";

/**
 * Zone 2: everything here follows the filters. Self-contained so it can be
 * promoted to its own tab later without a redesign.
 */
export default function ZonaResultados({
  data,
  estado,
  filtros,
  filtrosDados,
  hoje,
  alterar,
  erro,
  erroComDados,
  atualizadoEm,
  onTentar,
  mostrarFinanceiro,
}) {
  // Labels follow the selection that produced `data`, not the one on the
  // filter row: after a failed filter change they differ, and real numbers
  // must never carry another period's or filter's name.
  const filtrosRotulo = filtrosDados || filtros;
  const outraSelecao = Boolean(filtrosDados) && !mesmaSelecao(filtrosDados, filtros);
  const kpiProps = { kpis: data?.kpis, comparativo: data?.comparativo, filtros: filtrosRotulo, estado };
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
          mensagem={
            outraSelecao
              ? `Não foi possível carregar a nova seleção. Os números abaixo são de ${descreverSelecao(filtrosDados, hoje, data?.filtros_disponiveis)} (dados das ${atualizadoEm}).`
              : `Não foi possível atualizar. Mostrando dados das ${atualizadoEm}.`
          }
          onTentar={onTentar}
        />
      )}
      {erro ? (
        <EstadoErro mensagem="Não foi possível carregar o painel." onTentar={onTentar} />
      ) : (
        <div className="dash__grade">
          <div className="kpi-faixa">
            <KpiRecebido {...kpiProps} hoje={hoje} mostrarFinanceiro={mostrarFinanceiro} />
            {/* One card on a phone, three cards from 620 px up (CSS display: contents). */}
            <div className="kpi-grupo">
              <KpiVendido {...kpiProps} />
              <KpiAtendimentos {...kpiProps} />
              <KpiTicketMedio {...kpiProps} />
            </div>
          </div>
          <TendenciaDiaria serieDiaria={data?.serie_diaria} estado={estado} hoje={hoje} />
          <AluguelVenda itens={data?.grafico_aluguel_venda} kpis={data?.kpis} estado={estado} />
          <TabelaAtendentes
            vendido={data?.atendentes_total_vendido}
            conversao={data?.atendentes_taxa_conversao}
            kpis={data?.kpis}
            filtros={filtrosRotulo}
            alterar={alterar}
            estado={estado}
          />
          <MotivosNaoFechamento motivos={data?.motivos_nao_fechamento} kpis={data?.kpis} estado={estado} />
          <MotivosCancelamento motivos={data?.motivos_cancelamento} kpis={data?.kpis} estado={estado} />
          <CanalOrigem canais={data?.grafico_canal_origem} kpis={data?.kpis} alterar={alterar} estado={estado} />
          <TipoCliente tipos={data?.grafico_tipo_cliente} kpis={data?.kpis} alterar={alterar} estado={estado} />
        </div>
      )}
    </section>
  );
}
