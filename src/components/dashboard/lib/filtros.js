import { rotuloCategoria, nomeCompleto } from "./nomes";
import { normalizarFormasPagamento } from "./dados";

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

