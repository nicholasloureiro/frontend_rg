import CartaoGrafico from "./CartaoGrafico";
import { linhasAluguelVenda } from "./lib/linhas";
import { tituloAluguelVenda } from "./lib/titulos";
import { formatBRL, formatInt, numeroOuNulo } from "./lib/formatos";

const ticket = (v) => {
  const n = numeroOuNulo(v);
  return n === null || n === 0 ? null : n;
};

export default function AluguelVenda({ itens, kpis, estado }) {
  if (estado !== "carregando" && !Array.isArray(itens)) return null;
  const rows = linhasAluguelVenda(itens);
  const totalVendido = numeroOuNulo(kpis?.total_vendido);
  const soma = rows.reduce((a, r) => a + r.valor, 0);
  const aluguel = rows.find((r) => r.chave === "ALUGUEL")?.valor ?? 0;
  const venda = rows.find((r) => r.chave === "VENDA")?.valor ?? 0;
  const base = totalVendido ?? soma;
  const destaque = aluguel === venda ? null : aluguel > venda ? "ALUGUEL" : "VENDA";
  const max = Math.max(0, ...rows.map((r) => r.valor));
  const vazio = soma === 0 && !(totalVendido > 0);
  return (
    <CartaoGrafico
      id="aluguel-venda"
      className="col-av"
      titulo={tituloAluguelVenda({ aluguel, venda, total: base })}
      estado={estado}
      vazio={vazio ? "Nenhuma venda no período." : null}
    >
      <table className="dash-tabela">
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Tipo</span>
            </th>
            <th scope="col" className="num">Vendido</th>
            <th scope="col" className="num">OS</th>
            <th scope="col" className="num">Ticket</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.chave}>
              <th scope="row">
                {r.rotulo}
              </th>
              <td className="num">
                <span className="av__vendido">
                  <span className="av__vendido-trilho" aria-hidden="true">
                    <span
                      className={`av__barra ${r.chave === destaque ? "av__barra--destaque" : ""}`}
                      style={{ width: max > 0 ? `${(r.valor / max) * 100}%` : 0 }}
                    />
                  </span>
                  {formatBRL(r.valor)}
                </span>
              </td>
              <td className="num">{formatInt(r.quantidade)}</td>
              <td className="num">{formatBRL(r.ticket)}</td>
            </tr>
          ))}
          {kpis && (
            <tr className="av__linha-total">
              <th scope="row">
                Total
              </th>
              <td className="num">{formatBRL(totalVendido)}</td>
              <td className="num">{formatInt(kpis.atendimentos_fechados)}</td>
              <td className="num">{formatBRL(ticket(kpis.ticket_medio))}</td>
            </tr>
          )}
        </tbody>
      </table>
      {/* backend-spec: total vendido and OS count CANCELADA, ticket médio does not,
          so Total ÷ OS would not match the Ticket shown without this note. */}
      {numeroOuNulo(kpis?.atendimentos_cancelados) > 0 && ticket(kpis?.ticket_medio) !== null && (
        <p className="cartao__rodape">Total e OS incluem as canceladas; o ticket não.</p>
      )}
    </CartaoGrafico>
  );
}
