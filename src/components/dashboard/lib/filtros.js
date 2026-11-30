import { rotuloCategoria, nomeCompleto } from "./nomes";
import { normalizarFormasPagamento } from "./dados";
import { rotuloPeriodo } from "./periodo";

const lista = (v) => (Array.isArray(v) ? v : []);

export function opcoesDosFiltros(disponiveis) {
  return {
    atendentes: lista(disponiveis?.atendentes)
      .filter((a) => a && a.id !== undefined && a.id !== null)
      .map((a) => ({ valor: String(a.id), rotulo: nomeCompleto(a.nome) })),
    tipos: lista(disponiveis?.tipos_cliente).map((t) => ({ valor: t, rotulo: rotuloCategoria(t) })),
    pagamentos: normalizarFormasPagamento(disponiveis?.formas_pagamento).map((f) => ({ valor: f.chave, rotulo: f.rotulo })),
    canais: lista(disponiveis?.canais_origem).map((c) => ({ valor: c, rotulo: rotuloCategoria(c) })),
  };
}

export const CAMPOS = [
  ["atendente", "Atendente", "atendentes"],
  ["tipoCliente", "Tipo de cliente", "tipos"],
  ["formaPagamento", "Forma de pagamento", "pagamentos"],
  ["canalOrigem", "Canal de origem", "canais"],
];


const vazio = (v) => v === null || v === undefined || v === "";

export function mesmaSelecao(a, b) {
  if (!a || !b) return false;
  if (a.dataInicio !== b.dataInicio || a.dataFim !== b.dataFim) return false;
  return CAMPOS.every(([chave]) => (vazio(a[chave]) && vazio(b[chave])) || a[chave] === b[chave]);
}

// Plain-words version of the chips, for the banner that says which selection
// the numbers on screen belong to.
export function descreverSelecao(filtros, hoje, disponiveis) {
  const opcoes = opcoesDosFiltros(disponiveis);
  const partes = CAMPOS.filter(([chave]) => !vazio(filtros[chave])).map(([chave, rotulo, grupo]) => {
    const op = opcoes[grupo].find((o) => o.valor === String(filtros[chave]));
    return `${rotulo}: ${op ? op.rotulo : String(filtros[chave])}`;
  });
  return [rotuloPeriodo(filtros, hoje), ...(partes.length ? partes : ["sem filtros"])].join(", ");
}
