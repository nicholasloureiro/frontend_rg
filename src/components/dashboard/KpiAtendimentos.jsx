import Kpi from "./Kpi";
import Delta from "./Delta";
import { calcularDelta, rotuloComparativo } from "./lib/comparativo";
import { formatInt, formatPct, numeroOuNulo, plural } from "./lib/formatos";
import { montarDesfechos } from "./lib/dados";

export default function KpiAtendimentos({ kpis, comparativo, filtros, estado }) {
  const total = numeroOuNulo(kpis?.total_atendimentos);
  const fechados = numeroOuNulo(kpis?.atendimentos_fechados);
  const taxa = total > 0 ? numeroOuNulo(kpis?.taxa_conversao) : null;
  const { segmentos } = montarDesfechos(kpis);
  return (
    <Kpi id="kpi-atendimentos" className="col-atendimentos" rotulo="Atendimentos" estado={estado}>
      {total === null ? (
        <p className="kpi__valor">indisponível</p>
      ) : (
        <>
          <p className="kpi__valor">
            {formatInt(total)} → {plural(fechados ?? 0, "fechado", "fechados")}
          </p>
          {total === 0 ? (
            <p className="kpi__nota">Nenhum atendimento no período · conversão —</p>
          ) : (
            <>
              <p className="kpi__secundario">{formatPct(taxa)} de conversão</p>
              <Delta
                delta={calcularDelta(taxa, comparativo?.kpis?.taxa_conversao, "pp")}
                rotulo={rotuloComparativo(comparativo, filtros.dataInicio, filtros.dataFim)}
              />
              {segmentos.length > 0 && (
                <>
                  <div className="desfecho" aria-hidden="true">
                    {segmentos.map((s) => (
                      <span
                        key={s.chave}
                        className={`desfecho__seg cor-${s.chave}`}
                        style={{ width: `${s.pct}%` }}
                        title={`${s.varios.charAt(0).toUpperCase()}${s.varios.slice(1)}: ${formatInt(s.quantidade)} (${formatPct(s.pct)})`}
                      />
                    ))}
                  </div>
                  <ul className="desfecho__legenda" aria-label="Desfecho dos atendimentos">
                    {segmentos.map((s) => (
                      <li key={s.chave}>
                        <span className={`amostra cor-${s.chave}`} aria-hidden="true" />
                        {plural(s.quantidade, s.um, s.varios)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </>
      )}
    </Kpi>
  );
}
