import Kpi from "./Kpi";
import Delta from "./Delta";
import { calcularDelta, rotuloComparativo } from "./lib/comparativo";
import { formatBRL, numeroOuNulo } from "./lib/formatos";

// Ticket médio only exists with closed orders; the API sends 0 for "none",
// which must read as "—", never as a real R$ 0,00 average.
const ticket = (v) => {
  const n = numeroOuNulo(v);
  return n === null || n === 0 ? null : n;
};

export default function KpiTicketMedio({ kpis, comparativo, filtros, estado }) {
  const temCampo = kpis && Object.prototype.hasOwnProperty.call(kpis, "ticket_medio");
  const total = ticket(kpis?.ticket_medio);
  const linhas = [
    ["Aluguel", "ticket_medio_aluguel"],
    ["Venda", "ticket_medio_venda"],
  ].filter(([, campo]) => kpis && Object.prototype.hasOwnProperty.call(kpis, campo));
  return (
    <Kpi id="kpi-ticket" className="col-ticket" rotulo="Ticket médio" estado={estado}>
      {!temCampo ? (
        <p className="kpi__valor">indisponível</p>
      ) : (
        <>
          <p className="kpi__valor">{formatBRL(total)}</p>
          {linhas.length > 0 && (
            <dl className="kpi__tabela">
              {linhas.map(([rotulo, campo]) => (
                <div key={campo} style={{ display: "contents" }}>
                  <dt>{rotulo}</dt>
                  <dd>{formatBRL(ticket(kpis[campo]))}</dd>
                </div>
              ))}
            </dl>
          )}
          <Delta
            delta={total === null ? null : calcularDelta(total, comparativo?.kpis?.ticket_medio)}
            rotulo={rotuloComparativo(comparativo, filtros.dataInicio, filtros.dataFim)}
          />
        </>
      )}
    </Kpi>
  );
}
