import { normalizePaymentMethod, paymentMethodLabel } from "../../../utils/paymentMethods";
import { numeroOuNulo } from "./formatos";

const lista = (v) => (Array.isArray(v) ? v : []);

export function mesclarAtendentes(vendido, conversao) {
  const porChave = new Map();
  const chave = (a) => (a.id !== undefined && a.id !== null ? `id:${a.id}` : `nome:${a.nome}`);
  for (const a of lista(vendido)) {
    porChave.set(chave(a), {
      id: a.id ?? null,
      nome: a.nome || "",
      total_vendido: numeroOuNulo(a.total_vendido) ?? 0,
      num_atendimentos: null,
      num_fechados: null,
      taxa_conversao: null,
    });
  }
  for (const a of lista(conversao)) {
    const atual = porChave.get(chave(a)) || {
      id: a.id ?? null,
      nome: a.nome || "",
      total_vendido: 0,
    };
    const atend = numeroOuNulo(a.num_atendimentos);
    const fech = numeroOuNulo(a.num_fechados);
    let taxa = numeroOuNulo(a.taxa_conversao);
    if (taxa === null && atend) taxa = ((fech || 0) / atend) * 100;
    porChave.set(chave(a), { ...atual, num_atendimentos: atend, num_fechados: fech, taxa_conversao: atend ? taxa : null });
  }
  // An attendant with attendances but no sale used to vanish from the old
  // chart (filtered with > 0); here they stay, at the bottom.
  return [...porChave.values()]
    .filter((a) => a.total_vendido > 0 || (a.num_atendimentos || 0) > 0)
    .sort(
      (a, b) =>
        b.total_vendido - a.total_vendido ||
        (b.num_fechados || 0) - (a.num_fechados || 0) ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

const DESFECHOS = [
  ["fechados", "atendimentos_fechados", "fechado", "fechados"],
  ["em_aberto", "atendimentos_em_aberto", "em aberto", "em aberto"],
  ["nao_fechados", "atendimentos_nao_fechados", "não fechado", "não fechados"],
  ["cancelados", "atendimentos_cancelados", "cancelado", "cancelados"],
];

// A missing count is left out, never derived: until the API sends
// atendimentos_em_aberto the bar shows an unlabelled remainder instead.
//
// backend-spec (settled) counts CANCELADA as closed, so atendimentos_fechados
// includes the cancelled orders; the bar needs exclusive groups or it counts
// them twice and hides the open ones. The design's API need 5 asks for
// exclusive groups instead. Only when all four counts arrive and add up to the
// total are they taken as exclusive; otherwise cancelados leave fechados.
export function montarDesfechos(kpis) {
  const total = numeroOuNulo(kpis?.total_atendimentos) ?? 0;
  if (!(total > 0)) return { base: 0, segmentos: [] };
  const todos = DESFECHOS.map(([chave, campo, um, varios]) => ({
    chave,
    um,
    varios,
    quantidade: numeroOuNulo(kpis[campo]),
  }));
  const fech = todos[0];
  const canc = todos[3];
  const exclusivos =
    todos.every((s) => s.quantidade !== null) && todos.reduce((a, s) => a + s.quantidade, 0) === total;
  if (!exclusivos && fech.quantidade !== null && canc.quantidade > 0) {
    fech.quantidade = Math.max(0, fech.quantidade - canc.quantidade);
    // The headline "N fechados" still includes them, so the legend says why
    // its fechados count is smaller.
    canc.um = "cancelado após fechar";
    canc.varios = "cancelados após fechar";
  }
  const presentes = todos.filter((s) => s.quantidade !== null && s.quantidade > 0);
  const soma = presentes.reduce((a, s) => a + s.quantidade, 0);
  const base = Math.max(total, soma);
  return { base, segmentos: presentes.map((s) => ({ ...s, pct: (s.quantidade / base) * 100 })) };
}

export const FASES_OS = [
  ["pendentes", "PENDENTE"],
  ["em_producao", "EM_PRODUCAO"],
  ["recusadas", "RECUSADA"],
  ["aguardando_retirada", "AGUARDANDO_RETIRADA"],
  ["aguardando_devolucao", "AGUARDANDO_DEVOLUCAO"],
  ["finalizadas", "FINALIZADO"],
  ["canceladas", "CANCELADA"],
  ["outras", "OUTRA"],
];

const FECHADAS = new Set(["EM_PRODUCAO", "AGUARDANDO_RETIRADA", "AGUARDANDO_DEVOLUCAO", "FINALIZADO"]);

export function achatarOsDoDia(os) {
  if (!os) return [];
  return FASES_OS.flatMap(([campo, fase]) =>
    [...lista(os[campo])]
      .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
      .map((o) => ({
        id: o.id,
        cliente: o.client_name || "",
        atendente: o.employee_name || "",
        valor: numeroOuNulo(o.total_value),
        fase,
      })),
  );
}

export function contarOsDoDia(os) {
  const porFase = {};
  for (const [campo, fase] of FASES_OS) porFase[fase] = lista(os?.[campo]).length;
  const soma = Object.values(porFase).reduce((a, n) => a + n, 0);
  const fechadas = Object.entries(porFase)
    .filter(([f]) => FECHADAS.has(f))
    .reduce((a, [, n]) => a + n, 0);
  return { total: numeroOuNulo(os?.total_do_dia) ?? soma, listadas: soma, porFase, fechadas, pendentes: porFase.PENDENTE };
}

export function montarSerie(pontos, medida) {
  const contexto = lista(pontos).map((p) => ({ x: p.data, y: numeroOuNulo(p[medida]) ?? 0 }));
  const periodo = lista(pontos)
    .filter((p) => p.no_periodo)
    .map((p) => ({ x: p.data, y: numeroOuNulo(p[medida]) ?? 0 }));
  const ultimo = periodo.length ? periodo[periodo.length - 1] : null;
  const todosZero = contexto.every((p) => p.y === 0);
  let maximo = null;
  if (periodo.length > 1 && !todosZero) {
    const m = periodo.reduce((acc, p) => (p.y > acc.y ? p : acc), periodo[0]);
    if (m.x !== ultimo.x && m.y > 0) maximo = m;
  }
  return { contexto, periodo, ultimo, maximo, todosZero };
}

export function conversaoCanal(row) {
  const a = numeroOuNulo(row?.atendimentos) ?? 0;
  if (!(a > 0)) return null;
  return ((numeroOuNulo(row.atendimentos_fechados) ?? 0) / a) * 100;
}

// The current backend sends ["PIX", …]; the redesigned one {chave, rotulo}.
export function normalizarFormasPagamento(formas) {
  const out = new Map();
  for (const f of lista(formas)) {
    const bruto = typeof f === "object" && f !== null ? f.chave : f;
    const chave = normalizePaymentMethod(bruto);
    if (!chave || out.has(chave)) continue;
    const rotulo = typeof f === "object" && f?.rotulo ? f.rotulo : paymentMethodLabel(chave);
    out.set(chave, { chave, rotulo });
  }
  return [...out.values()].sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR"));
}
