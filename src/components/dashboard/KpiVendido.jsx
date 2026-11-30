import Kpi from "./Kpi";
import Delta from "./Delta";
import { calcularDelta, rotuloComparativo } from "./lib/comparativo";
import { formatBRL, numeroOuNulo } from "./lib/formatos";

export default function KpiVendido({ kpis, comparativo, filtros, estado }) {
  const valor = numeroOuNulo(kpis?.total_vendido);
  return (
    <Kpi
      id="kpi-vendido"
      className="col-vendido"
      rotulo="Vendido"
      dicaRotulo="Valor das OS fechadas abertas no período (não é o dinheiro que entrou)"
      estado={estado}
    >
      <p className="kpi__valor">{valor === null ? "indisponível" : formatBRL(valor)}</p>
      <Delta
        delta={calcularDelta(valor, comparativo?.kpis?.total_vendido)}
        rotulo={rotuloComparativo(comparativo, filtros.dataInicio, filtros.dataFim)}
      />
    </Kpi>
  );
}
