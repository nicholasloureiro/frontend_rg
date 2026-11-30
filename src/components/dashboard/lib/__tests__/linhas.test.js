import { describe, it, expect } from "vitest";
import { linhasMotivos, linhasCanal, linhasTipoCliente, linhasAluguelVenda } from "../linhas";

describe("linhasMotivos", () => {
  it("rótulo em caixa normal, maior primeiro, sem motivo no fim", () => {
    const out = linhasMotivos([
      { motivo: "SEM MOTIVO INFORMADO", quantidade: 9, percentual: 50 },
      { motivo: "PREÇO", quantidade: 5, percentual: 30 },
      { motivo: "SÓ PESQUISANDO", quantidade: 6, percentual: 20 },
    ]);
    expect(out.map((r) => r.rotulo)).toEqual(["Só pesquisando", "Preço", "Sem motivo informado"]);
  });
  it("lista ausente vira vazia", () => {
    expect(linhasMotivos(undefined)).toEqual([]);
  });
});

describe("linhasCanal", () => {
  it("conversão por canal e Não informado no fim", () => {
    const out = linhasCanal([
      { canal: "NÃO INFORMADO", atendimentos: 9, atendimentos_fechados: 1 },
      { canal: "INDICACAO", atendimentos: 6, atendimentos_fechados: 3 },
    ]);
    expect(out[0]).toMatchObject({ rotulo: "Indicação", valor: 6, secundario: 3, conversao: 50 });
    expect(out[1].rotulo).toBe("Não informado");
  });
});

describe("linhasTipoCliente", () => {
  it("descarta linhas zeradas", () => {
    const out = linhasTipoCliente([
      { tipo: "NOIVO", total_vendido: 0, atendimentos_fechados: 0 },
      { tipo: "PADRINHO", total_vendido: 100, atendimentos_fechados: 1 },
    ]);
    expect(out.map((r) => r.rotulo)).toEqual(["Padrinho"]);
  });
});

describe("linhasAluguelVenda", () => {
  it("baldes fixos na ordem natural; aluguel+venda e outros só com valor", () => {
    const out = linhasAluguelVenda([
      { tipo: "VENDA", valor_total: 690, quantidade_os: 1 },
      { tipo: "ALUGUEL", valor_total: 3410, quantidade_os: 8 },
      { tipo: "Aluguel + Venda", valor_total: 500, quantidade_os: 1 },
    ]);
    expect(out.map((r) => r.chave)).toEqual(["ALUGUEL", "VENDA", "ALUGUEL_VENDA"]);
    expect(out[0].ticket).toBeCloseTo(426.25);
  });
  it("venda ausente aparece com zero e ticket nulo", () => {
    const out = linhasAluguelVenda([{ tipo: "ALUGUEL", valor_total: 10, quantidade_os: 1 }]);
    expect(out[1]).toMatchObject({ chave: "VENDA", valor: 0, ticket: null });
  });
});
