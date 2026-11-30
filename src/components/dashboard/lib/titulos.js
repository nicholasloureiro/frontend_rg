import { formatBRL, formatInt, formatPct, formatDataCurta, formatMes, plural, numeroOuNulo } from "./formatos";
import { indiceDestaque } from "./listas";

export function resumoAtraso({ retiradas = 0, devolucoes = 0 } = {}) {
  const partes = [];
  if (devolucoes > 0) partes.push(plural(devolucoes, "devolução", "devoluções"));
  if (retiradas > 0) partes.push(plural(retiradas, "retirada", "retiradas"));
  return partes.join(" e ");
}

export function tituloOsDoDia({ total = 0, fechadas = 0, pendentes = 0 } = {}) {
  if (!total) return "Nenhuma OS aberta hoje";
  const abertas = total === 1 ? "1 OS aberta hoje" : `${formatInt(total)} OS abertas hoje`;
  return `${abertas}: ${plural(fechadas, "fechada", "fechadas")}, ${plural(pendentes, "pendente", "pendentes")}`;
}

export const MEDIDAS = {
  total_recebido: { rotulo: "Recebido", dinheiro: true },
  total_vendido: { rotulo: "Vendido", dinheiro: true },
  atendimentos_fechados: { rotulo: "Atendimentos fechados", dinheiro: false },
};

export const formatMedida = (medida, valor) =>
  MEDIDAS[medida]?.dinheiro ? formatBRL(valor) : formatInt(valor);

export function tituloTendencia(pontos = [], medida, { hoje, granularidade = "dia" } = {}) {
  const nome = MEDIDAS[medida]?.rotulo || "Recebido";
  const mensal = granularidade === "mes";
  const valor = (p) => numeroOuNulo(p[medida]) ?? 0;
  const noPeriodo = pontos.filter((p) => p.no_periodo);
  const fallback = `${nome} por ${mensal ? "mês" : "dia"}`;
  if (pontos.length === 0 || pontos.every((p) => valor(p) === 0)) return fallback;

  if (!mensal && noPeriodo.length === 1) {
    const p = noPeriodo[0];
    const quando = p.data === hoje ? "hoje" : `em ${formatDataCurta(p.data)}`;
    if (pontos.length === 1) return `${nome} ${quando}: ${formatMedida(medida, valor(p))}`;
    return `${nome} nos últimos ${pontos.length} dias: ${quando}, ${formatMedida(medida, valor(p))}`;
  }
  if (noPeriodo.length === 0) return fallback;
  const melhor = noPeriodo.reduce((m, p) => (valor(p) > valor(m) ? p : m), noPeriodo[0]);
  if (valor(melhor) === 0) return fallback;
  const quando = mensal ? `melhor mês foi ${formatMes(melhor.data)}` : `melhor dia foi ${formatDataCurta(melhor.data)}`;
  return `${fallback}: ${quando} (${formatMedida(medida, valor(melhor))})`;
}

export function tituloAtendentes(rows = [], { filtrado = false } = {}) {
  const fallback = "Vendas e conversão por atendente";
  if (filtrado && rows.length === 1) {
    const r = rows[0];
    return `${r.rotulo}: ${formatBRL(r.total_vendido)} vendidos, ${formatPct(r.taxa_conversao)} de conversão`;
  }
  if (rows.length < 2) return fallback;
  const comValor = rows.map((r) => ({ ...r, valor: r.total_vendido }));
  if (indiceDestaque(comValor, "valor") !== 0) return fallback;
  const total = rows.reduce((a, r) => a + (Number(r.total_vendido) || 0), 0);
  const topo = rows[0];
  return `${topo.rotulo} lidera as vendas: ${formatBRL(topo.total_vendido)} (${formatPct((topo.total_vendido / total) * 100)} do total)`;
}

const topoUnico = (rows) => (indiceDestaque(rows, "valor") === 0 ? rows[0] : null);

const pctDe = (row, total) => {
  if (row.percentual !== undefined && row.percentual !== null) return row.percentual;
  return total > 0 ? (row.valor / total) * 100 : null;
};

export function tituloMotivo(rows = []) {
  const t = topoUnico(rows);
  if (!t) return "Motivos de não fechamento";
  const total = rows.reduce((a, r) => a + r.valor, 0);
  return `“${t.rotulo}” é o principal motivo de não fechamento (${formatPct(pctDe(t, total))})`;
}

export function tituloCancelamento(rows = []) {
  const t = topoUnico(rows);
  if (!t) return "Motivos de cancelamento pós-venda";
  const total = rows.reduce((a, r) => a + r.valor, 0);
  return `“${t.rotulo}” responde por ${formatPct(pctDe(t, total))} dos cancelamentos`;
}

export function tituloCanal(rows = [], totalAtendimentos) {
  const t = topoUnico(rows);
  if (!t) return "Atendimentos por canal de origem";
  const total = totalAtendimentos ?? rows.reduce((a, r) => a + r.valor, 0);
  return `${t.rotulo} trouxe mais clientes: ${formatInt(t.valor)} de ${formatInt(total)} atendimentos`;
}

export function tituloTipoCliente(rows = [], totalVendido) {
  const t = topoUnico(rows);
  const total = totalVendido ?? rows.reduce((a, r) => a + r.valor, 0);
  if (!t || !(total > 0)) return "Vendido por tipo de cliente";
  return `${t.rotulo} responde por ${formatPct((t.valor / total) * 100)} do vendido`;
}

export function tituloAluguelVenda({ aluguel = 0, venda = 0, total = 0 } = {}) {
  if (!(total > 0) || aluguel === venda) return "Aluguel × venda";
  const [nome, valor] = aluguel > venda ? ["Aluguel", aluguel] : ["Venda", venda];
  return `${nome} é ${formatPct((valor / total) * 100)} do valor vendido`;
}
