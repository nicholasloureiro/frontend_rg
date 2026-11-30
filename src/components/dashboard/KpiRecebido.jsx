import { Link } from "react-router-dom";
import Kpi from "./Kpi";
import Delta from "./Delta";
import { calcularDelta, rotuloComparativo } from "./lib/comparativo";
import { formatBRL, numeroOuNulo } from "./lib/formatos";
import { rotuloPeriodo } from "./lib/periodo";

export default function KpiRecebido({ kpis, comparativo, filtros, hoje, estado, mostrarFinanceiro }) {
  const periodo = rotuloPeriodo(filtros, hoje);
  const rotulo = periodo === "Hoje" ? "Recebido" : `Recebido · ${periodo}`;
  const valor = numeroOuNulo(kpis?.total_recebido);
  const voucher = numeroOuNulo(kpis?.total_voucher_utilizado);
  const delta = calcularDelta(valor, comparativo?.kpis?.total_recebido);
  return (
    <Kpi id="kpi-recebido" className="kpi--cartao col-recebido" rotulo={rotulo} estado={estado}>
      <p className="kpi__valor kpi__valor--heroi">{valor === null ? "indisponível" : formatBRL(valor)}</p>
      {valor === 0 && <p className="kpi__nota">nenhum pagamento no período</p>}
      <Delta delta={delta} rotulo={rotuloComparativo(comparativo, filtros.dataInicio, filtros.dataFim)} />
      {voucher > 0 && <p className="kpi__nota">+ {formatBRL(voucher)} em voucher (não entra no caixa)</p>}
      {/* Attendants cannot open Financeiro, so the link would be a dead end for them. */}
      {mostrarFinanceiro && (
        <p className="cartao__rodape">
          <Link to="/financeiro" className="dash-link">
            Conferir no Financeiro ›
          </Link>
        </p>
      )}
    </Kpi>
  );
}
