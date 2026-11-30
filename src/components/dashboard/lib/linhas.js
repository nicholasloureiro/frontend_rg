import { rotuloCategoria } from "./nomes";
import { numeroOuNulo } from "./formatos";
import { ordenarComFixosNoFim, dobrarCauda } from "./listas";
import { conversaoCanal } from "./dados";

const lista = (v) => (Array.isArray(v) ? v : []);

// Normalises each API list into {rotulo, valor, …} rows, sorted with the
// "no answer" buckets last and the tail folded into "Outros".
export function linhasMotivos(itens) {
  const rows = lista(itens).map((m) => ({
    rotulo: rotuloCategoria(m.motivo),
    valor: numeroOuNulo(m.quantidade) ?? 0,
    percentual: numeroOuNulo(m.percentual),
  }));
  return dobrarCauda(ordenarComFixosNoFim(rows, "valor"), 6);
}

export function linhasCanal(itens) {
  const rows = lista(itens).map((c) => ({
    rotulo: rotuloCategoria(c.canal),
    valor: numeroOuNulo(c.atendimentos) ?? 0,
    secundario: numeroOuNulo(c.atendimentos_fechados) ?? 0,
    canal: c.canal,
  }));
  return dobrarCauda(ordenarComFixosNoFim(rows, "valor"), 6).map((r) => ({
    ...r,
    conversao: conversaoCanal({ atendimentos: r.valor, atendimentos_fechados: r.secundario }),
  }));
}

export function linhasTipoCliente(itens) {
  const rows = lista(itens)
    .map((t) => ({
      rotulo: rotuloCategoria(t.tipo),
      valor: numeroOuNulo(t.total_vendido) ?? 0,
      secundario: numeroOuNulo(t.atendimentos_fechados) ?? 0,
      tipo: t.tipo,
    }))
    .filter((r) => r.valor > 0 || r.secundario > 0);
  return dobrarCauda(ordenarComFixosNoFim(rows, "valor"), 6);
}

const BALDES = [
  ["ALUGUEL", "Aluguel"],
  ["VENDA", "Venda"],
  ["ALUGUEL_VENDA", "Aluguel + venda"],
  ["OUTROS", "Outros"],
];

const balde = (tipo) => {
  const t = String(tipo ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s*\+\s*/g, "_")
    .replace(/\s+/g, "_");
  return BALDES.some(([k]) => k === t) ? t : "OUTROS";
};

export function linhasAluguelVenda(itens) {
  const soma = {};
  for (const it of lista(itens)) {
    const k = balde(it.tipo);
    const atual = soma[k] || { valor: 0, quantidade: 0 };
    soma[k] = {
      valor: atual.valor + (numeroOuNulo(it.valor_total) ?? 0),
      quantidade: atual.quantidade + (numeroOuNulo(it.quantidade_os) ?? 0),
    };
  }
  return BALDES.filter(([k]) => k === "ALUGUEL" || k === "VENDA" || soma[k]?.quantidade > 0)
    .map(([k, rotulo]) => {
      const s = soma[k] || { valor: 0, quantidade: 0 };
      return { chave: k, rotulo, valor: s.valor, quantidade: s.quantidade, ticket: s.quantidade > 0 ? s.valor / s.quantidade : null };
    });
}
