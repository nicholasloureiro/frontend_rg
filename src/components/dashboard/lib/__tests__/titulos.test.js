import { describe, it, expect } from "vitest";
import {
  resumoAtraso,
  tituloOsDoDia,
  tituloTendencia,
  tituloAtendentes,
  tituloMotivo,
  tituloCancelamento,
  tituloCanal,
  tituloTipoCliente,
  tituloAluguelVenda,
} from "../titulos";

const sp = (s) => s.replace(/\u00a0/g, " ");

describe("resumoAtraso", () => {
  it("singular e plural", () => {
    expect(resumoAtraso({ retiradas: 1, devolucoes: 2 })).toBe("2 devoluções e 1 retirada");
    expect(resumoAtraso({ retiradas: 0, devolucoes: 1 })).toBe("1 devolução");
    expect(resumoAtraso({ retiradas: 3, devolucoes: 0 })).toBe("3 retiradas");
    expect(resumoAtraso({})).toBe("");
  });
});

describe("tituloOsDoDia", () => {
  it("normal, singular e vazio", () => {
    expect(tituloOsDoDia({ total: 12, fechadas: 6, pendentes: 3 })).toBe("12 OS abertas hoje: 6 fechadas, 3 pendentes");
    expect(tituloOsDoDia({ total: 1, fechadas: 1, pendentes: 0 })).toBe("1 OS aberta hoje: 1 fechada, 0 pendentes");
    expect(tituloOsDoDia({ total: 0 })).toBe("Nenhuma OS aberta hoje");
  });
});

describe("tituloTendencia", () => {
  const pontos = [
    { data: "2026-11-28", no_periodo: false, total_recebido: 4310 },
    { data: "2026-11-29", no_periodo: false, total_recebido: 100 },
    { data: "2026-11-30", no_periodo: true, total_recebido: 3240 },
  ];
  it("dia único, hoje", () => {
    expect(sp(tituloTendencia(pontos, "total_recebido", { hoje: "2026-11-30" }))).toBe(
      "Recebido nos últimos 3 dias: hoje, R$ 3.240,00",
    );
  });
  it("série de um ponto não escreve \"últimos 1 dias\"", () => {
    const um = [{ data: "2026-11-30", no_periodo: true, total_recebido: 3240 }];
    expect(sp(tituloTendencia(um, "total_recebido", { hoje: "2026-11-30" }))).toBe("Recebido hoje: R$ 3.240,00");
  });
  it("dia único que não é hoje", () => {
    const p = pontos.map((x) => ({ ...x, no_periodo: x.data === "2026-11-28" }));
    expect(sp(tituloTendencia(p, "total_recebido", { hoje: "2026-11-30" }))).toBe(
      "Recebido nos últimos 3 dias: em 28/11, R$ 4.310,00",
    );
  });
  it("período: melhor dia; contagens inteiras", () => {
    const p = pontos.map((x) => ({ ...x, no_periodo: true, atendimentos_fechados: x.data === "2026-11-29" ? 9 : 1 }));
    expect(sp(tituloTendencia(p, "total_recebido", { hoje: "2026-11-30" }))).toBe(
      "Recebido por dia: melhor dia foi 28/11 (R$ 4.310,00)",
    );
    expect(tituloTendencia(p, "atendimentos_fechados", { hoje: "2026-11-30" })).toBe(
      "Atendimentos fechados por dia: melhor dia foi 29/11 (9)",
    );
  });
  it("tudo zero", () => {
    const p = pontos.map((x) => ({ ...x, total_recebido: 0 }));
    expect(tituloTendencia(p, "total_recebido", { hoje: "2026-11-30" })).toBe("Recebido por dia");
  });
  it("granularidade mensal", () => {
    const p = [
      { data: "2026-10-01", no_periodo: true, total_vendido: 10 },
      { data: "2026-11-01", no_periodo: true, total_vendido: 20 },
    ];
    expect(sp(tituloTendencia(p, "total_vendido", { hoje: "2026-11-30", granularidade: "mes" }))).toBe(
      "Vendido por mês: melhor mês foi nov/26 (R$ 20,00)",
    );
  });
});

describe("tituloAtendentes", () => {
  const rows = [
    { nome: "Maria Lima", rotulo: "Maria L.", total_vendido: 2150, taxa_conversao: 66.7 },
    { nome: "Paula Souza", rotulo: "Paula S.", total_vendido: 1950, taxa_conversao: 60 },
  ];
  it("líder", () => {
    expect(sp(tituloAtendentes(rows))).toBe("Maria L. lidera as vendas: R$ 2.150,00 (52,4% do total)");
  });
  it("empate ou um só", () => {
    expect(tituloAtendentes([rows[0], { ...rows[1], total_vendido: 2150 }])).toBe("Vendas e conversão por atendente");
    expect(tituloAtendentes([rows[0]])).toBe("Vendas e conversão por atendente");
    expect(tituloAtendentes([])).toBe("Vendas e conversão por atendente");
  });
  it("filtrado por um atendente", () => {
    expect(sp(tituloAtendentes([rows[0]], { filtrado: true }))).toBe(
      "Maria L.: R$ 2.150,00 vendidos, 66,7% de conversão",
    );
  });
});

describe("títulos de listas", () => {
  const motivos = [
    { rotulo: "Preço", valor: 5, percentual: 41.7 },
    { rotulo: "Não tinha modelo", valor: 3, percentual: 25 },
  ];
  it("motivo", () => {
    expect(tituloMotivo(motivos)).toBe("“Preço” é o principal motivo de não fechamento (41,7%)");
    expect(tituloMotivo([])).toBe("Motivos de não fechamento");
    expect(tituloMotivo([motivos[0], { ...motivos[1], valor: 5 }])).toBe("Motivos de não fechamento");
    expect(tituloMotivo([{ rotulo: "Sem motivo informado", valor: 4, percentual: 80 }])).toBe(
      "Motivos de não fechamento",
    );
  });
  it("cancelamento", () => {
    expect(tituloCancelamento([{ rotulo: "Evento adiado", valor: 2, percentual: 50 }, { rotulo: "Desistiu", valor: 1, percentual: 25 }])).toBe(
      "“Evento adiado” responde por 50,0% dos cancelamentos",
    );
    expect(tituloCancelamento([])).toBe("Motivos de cancelamento pós-venda");
  });
  it("canal", () => {
    expect(tituloCanal([{ rotulo: "Indicação", valor: 6 }, { rotulo: "Instagram", valor: 4 }], 14)).toBe(
      "Indicação trouxe mais clientes: 6 de 14 atendimentos",
    );
    expect(tituloCanal([{ rotulo: "Não informado", valor: 6 }], 6)).toBe("Atendimentos por canal de origem");
  });
  it("tipo de cliente", () => {
    expect(tituloTipoCliente([{ rotulo: "Padrinho", valor: 1894 }, { rotulo: "Noivo", valor: 1210 }], 4100)).toBe(
      "Padrinho responde por 46,2% do vendido",
    );
    expect(tituloTipoCliente([], 0)).toBe("Vendido por tipo de cliente");
  });
  it("aluguel × venda", () => {
    expect(tituloAluguelVenda({ aluguel: 3410, venda: 690, total: 4100 })).toBe("Aluguel é 83,2% do valor vendido");
    expect(tituloAluguelVenda({ aluguel: 100, venda: 900, total: 1000 })).toBe("Venda é 90,0% do valor vendido");
    expect(tituloAluguelVenda({ aluguel: 0, venda: 0, total: 0 })).toBe("Aluguel × venda");
    expect(tituloAluguelVenda({ aluguel: 5, venda: 5, total: 10 })).toBe("Aluguel × venda");
  });
});
