import { describe, it, expect } from "vitest";
import {
  mesclarAtendentes,
  montarDesfechos,
  achatarOsDoDia,
  contarOsDoDia,
  montarSerie,
  conversaoCanal,
  normalizarFormasPagamento,
} from "../dados";

describe("mesclarAtendentes", () => {
  it("mescla por id, mantém quem não vendeu e ordena", () => {
    const vendido = [
      { id: 1, nome: "Maria Lima", total_vendido: "1200.00" },
      { id: 2, nome: "Paula Souza", total_vendido: 2150 },
    ];
    const conversao = [
      { id: 1, nome: "Maria Lima", num_atendimentos: 5, num_fechados: 3, taxa_conversao: 60 },
      { id: 2, nome: "Paula Souza", num_atendimentos: 6, num_fechados: 4, taxa_conversao: 66.67 },
      { id: 3, nome: "Rita Costa", num_atendimentos: 3, num_fechados: 0, taxa_conversao: 0 },
    ];
    const out = mesclarAtendentes(vendido, conversao);
    expect(out.map((x) => x.id)).toEqual([2, 1, 3]);
    expect(out[1]).toMatchObject({ total_vendido: 1200, num_atendimentos: 5, num_fechados: 3 });
    expect(out[2]).toMatchObject({ nome: "Rita Costa", total_vendido: 0, taxa_conversao: 0 });
  });
  it("atendente só no vendido fica sem conversão", () => {
    const out = mesclarAtendentes([{ id: 9, nome: "Ana", total_vendido: 10 }], []);
    expect(out[0]).toMatchObject({ id: 9, num_atendimentos: null, taxa_conversao: null });
  });
  it("desempata por fechados e nome", () => {
    const out = mesclarAtendentes(
      [],
      [
        { id: 1, nome: "Bia", num_atendimentos: 2, num_fechados: 0 },
        { id: 2, nome: "Ana", num_atendimentos: 2, num_fechados: 0 },
        { id: 3, nome: "Cris", num_atendimentos: 2, num_fechados: 1 },
      ],
    );
    expect(out.map((x) => x.nome)).toEqual(["Cris", "Ana", "Bia"]);
  });
  it("tolera listas ausentes", () => {
    expect(mesclarAtendentes(undefined, null)).toEqual([]);
  });
});

describe("montarDesfechos", () => {
  it("segmentos na ordem do funil e somam o total", () => {
    const seg = montarDesfechos({
      total_atendimentos: 14,
      atendimentos_fechados: 8,
      atendimentos_em_aberto: 3,
      atendimentos_nao_fechados: 2,
      atendimentos_cancelados: 1,
    });
    expect(seg.segmentos.map((s) => s.chave)).toEqual(["fechados", "em_aberto", "nao_fechados", "cancelados"]);
    expect(seg.segmentos.reduce((a, s) => a + s.quantidade, 0)).toBe(14);
    expect(seg.segmentos[0].pct).toBeCloseTo(57.14, 1);
    expect(seg.base).toBe(14);
  });
  it("omite zeros e não inventa o campo ausente", () => {
    const seg = montarDesfechos({ total_atendimentos: 10, atendimentos_fechados: 5, atendimentos_nao_fechados: 0 });
    expect(seg.segmentos.map((s) => s.chave)).toEqual(["fechados"]);
    expect(seg.base).toBe(10);
  });
  it("fechados inclui as canceladas (backend-spec): o segmento fechados desconta as canceladas", () => {
    const seg = montarDesfechos({
      total_atendimentos: 10,
      atendimentos_fechados: 6,
      atendimentos_nao_fechados: 3,
      atendimentos_cancelados: 1,
    });
    const por = Object.fromEntries(seg.segmentos.map((s) => [s.chave, s]));
    expect(por.fechados.quantidade).toBe(5);
    expect(por.cancelados.quantidade).toBe(1);
    expect(por.cancelados.varios).toBe("cancelados após fechar");
    expect(seg.base).toBe(10);
    // The open order stays visible as the unlabelled remainder.
    expect(seg.segmentos.reduce((a, s) => a + s.quantidade, 0)).toBe(9);
  });
  it("com em_aberto, sobreposição detectada pela soma também desconta", () => {
    const seg = montarDesfechos({
      total_atendimentos: 10,
      atendimentos_fechados: 6,
      atendimentos_em_aberto: 1,
      atendimentos_nao_fechados: 3,
      atendimentos_cancelados: 1,
    });
    expect(seg.segmentos.find((s) => s.chave === "fechados").quantidade).toBe(5);
    expect(seg.segmentos.reduce((a, s) => a + s.quantidade, 0)).toBe(10);
  });
  it("total zero → vazio", () => {
    expect(montarDesfechos({ total_atendimentos: 0 }).segmentos).toEqual([]);
    expect(montarDesfechos(undefined).segmentos).toEqual([]);
  });
});

describe("achatarOsDoDia / contarOsDoDia", () => {
  const os = {
    finalizadas: [{ id: 3, client_name: "C", total_value: "10.00", employee_name: "E" }],
    pendentes: [
      { id: 1, client_name: "A" },
      { id: 5, client_name: "B" },
    ],
    em_producao: [{ id: 4, client_name: "D" }],
    total_do_dia: 4,
  };
  it("ordem das fases, id desc, adiciona fase", () => {
    const out = achatarOsDoDia(os);
    expect(out.map((x) => [x.id, x.fase])).toEqual([
      [5, "PENDENTE"],
      [1, "PENDENTE"],
      [4, "EM_PRODUCAO"],
      [3, "FINALIZADO"],
    ]);
    expect(out[3]).toMatchObject({ cliente: "C", atendente: "E", valor: 10 });
  });
  it("listas ausentes toleradas", () => {
    expect(achatarOsDoDia(undefined)).toEqual([]);
    expect(achatarOsDoDia({ canceladas: [{ id: 7 }] })[0].fase).toBe("CANCELADA");
  });
  it("contagens", () => {
    expect(contarOsDoDia(os)).toMatchObject({ total: 4, fechadas: 2, pendentes: 2 });
    expect(contarOsDoDia(os).porFase.PENDENTE).toBe(2);
  });
});

describe("montarSerie", () => {
  const p = (data, no_periodo, total_recebido) => ({ data, no_periodo, total_recebido });
  it("dia único: só o ponto final em destaque", () => {
    const s = montarSerie([p("2026-11-28", false, 5), p("2026-11-29", false, 9), p("2026-11-30", true, 3)], "total_recebido");
    expect(s.contexto).toHaveLength(3);
    expect(s.periodo).toEqual([{ x: "2026-11-30", y: 3 }]);
    expect(s.ultimo).toEqual({ x: "2026-11-30", y: 3 });
    expect(s.maximo).toBeNull();
    expect(s.todosZero).toBe(false);
  });
  it("período inteiro: máximo diferente do último", () => {
    const s = montarSerie([p("2026-11-28", true, 5), p("2026-11-29", true, 9), p("2026-11-30", true, 3)], "total_recebido");
    expect(s.periodo).toHaveLength(3);
    expect(s.maximo).toEqual({ x: "2026-11-29", y: 9 });
  });
  it("tudo zero", () => {
    const s = montarSerie([p("2026-11-29", true, 0), p("2026-11-30", true, 0)], "total_recebido");
    expect(s.todosZero).toBe(true);
    expect(s.maximo).toBeNull();
  });
});

describe("conversaoCanal", () => {
  it("zero atendimentos → null", () => {
    expect(conversaoCanal({ atendimentos: 0, atendimentos_fechados: 0 })).toBeNull();
    expect(conversaoCanal({ atendimentos: 6, atendimentos_fechados: 4 })).toBeCloseTo(66.67, 1);
  });
});

describe("normalizarFormasPagamento", () => {
  it("aceita texto ou {chave, rotulo}", () => {
    expect(normalizarFormasPagamento(["PIX", "credito"])).toEqual([
      { chave: "credito", rotulo: "Crédito" },
      { chave: "pix", rotulo: "Pix" },
    ]);
    expect(normalizarFormasPagamento([{ chave: "voucher", rotulo: "Voucher" }])).toEqual([
      { chave: "voucher", rotulo: "Voucher" },
    ]);
    expect(normalizarFormasPagamento(null)).toEqual([]);
  });
});
