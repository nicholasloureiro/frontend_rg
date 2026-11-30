import { describe, it, expect } from "vitest";
import {
  resolverPeriodo,
  presetDoPeriodo,
  queryParaFiltros,
  periodoParaQuery,
  diasNoPeriodo,
  rotuloPeriodo,
} from "../periodo";

const HOJE = "2026-11-30";

describe("resolverPeriodo", () => {
  it("cada atalho", () => {
    expect(resolverPeriodo("hoje", HOJE)).toEqual({ dataInicio: HOJE, dataFim: HOJE });
    expect(resolverPeriodo("ontem", HOJE)).toEqual({ dataInicio: "2026-11-29", dataFim: "2026-11-29" });
    expect(resolverPeriodo("7dias", HOJE)).toEqual({ dataInicio: "2026-11-24", dataFim: HOJE });
    expect(resolverPeriodo("mes", HOJE)).toEqual({ dataInicio: "2026-11-01", dataFim: HOJE });
    expect(resolverPeriodo("mes_passado", HOJE)).toEqual({ dataInicio: "2026-10-01", dataFim: "2026-10-31" });
  });
  it("virada de mês e janeiro", () => {
    expect(resolverPeriodo("ontem", "2026-03-01")).toEqual({ dataInicio: "2026-02-28", dataFim: "2026-02-28" });
    expect(resolverPeriodo("mes_passado", "2027-01-15")).toEqual({ dataInicio: "2026-12-01", dataFim: "2026-12-31" });
    expect(resolverPeriodo("7dias", "2026-12-03")).toEqual({ dataInicio: "2026-11-27", dataFim: "2026-12-03" });
  });
  it("ano bissexto", () => {
    expect(resolverPeriodo("mes_passado", "2028-03-10")).toEqual({ dataInicio: "2028-02-01", dataFim: "2028-02-29" });
    expect(resolverPeriodo("ontem", "2028-03-01")).toEqual({ dataInicio: "2028-02-29", dataFim: "2028-02-29" });
  });
});

describe("presetDoPeriodo", () => {
  it("reconhece atalhos e cai em custom", () => {
    expect(presetDoPeriodo({ dataInicio: HOJE, dataFim: HOJE }, HOJE)).toBe("hoje");
    expect(presetDoPeriodo({ dataInicio: "2026-11-01", dataFim: HOJE }, HOJE)).toBe("mes");
    expect(presetDoPeriodo({ dataInicio: "2026-11-10", dataFim: "2026-11-12" }, HOJE)).toBe("custom");
  });
});

describe("queryParaFiltros / periodoParaQuery", () => {
  it("sem parâmetros = hoje", () => {
    expect(queryParaFiltros(new URLSearchParams(""), HOJE)).toEqual({
      dataInicio: HOJE,
      dataFim: HOJE,
      atendente: null,
      tipoCliente: null,
      formaPagamento: null,
      canalOrigem: null,
    });
  });
  it("ida e volta", () => {
    const filtros = {
      dataInicio: "2026-11-24",
      dataFim: HOJE,
      atendente: "12",
      tipoCliente: "PADRINHO",
      formaPagamento: "pix",
      canalOrigem: "INDICAÇÃO",
    };
    const q = periodoParaQuery(filtros, HOJE);
    expect(q).toEqual({ de: "2026-11-24", ate: HOJE, atendente: "12", tipo: "PADRINHO", pagamento: "pix", canal: "INDICAÇÃO" });
    expect(queryParaFiltros(new URLSearchParams(q), HOJE)).toEqual(filtros);
  });
  it("hoje não vai para a URL", () => {
    expect(periodoParaQuery({ dataInicio: HOJE, dataFim: HOJE }, HOJE)).toEqual({});
  });
  it("data inválida é ignorada", () => {
    const f = queryParaFiltros(new URLSearchParams("de=2026-13-40&ate=2026-11-20"), HOJE);
    expect(f.dataInicio).toBe("2026-11-20");
    expect(f.dataFim).toBe("2026-11-20");
  });
  it("De depois de Até é trocado", () => {
    const f = queryParaFiltros(new URLSearchParams("de=2026-11-28&ate=2026-11-20"), HOJE);
    expect(f.dataInicio).toBe("2026-11-20");
    expect(f.dataFim).toBe("2026-11-28");
  });
});

describe("diasNoPeriodo / rotuloPeriodo", () => {
  it("conta dias inclusivos", () => {
    expect(diasNoPeriodo("2026-11-24", HOJE)).toBe(7);
    expect(diasNoPeriodo(HOJE, HOJE)).toBe(1);
  });
  it("rótulos", () => {
    expect(rotuloPeriodo({ dataInicio: HOJE, dataFim: HOJE }, HOJE)).toBe("Hoje");
    expect(rotuloPeriodo({ dataInicio: "2026-11-24", dataFim: HOJE }, HOJE)).toBe("7 dias");
    expect(rotuloPeriodo({ dataInicio: "2026-11-10", dataFim: "2026-11-12" }, HOJE)).toBe("10/11 – 12/11");
    expect(rotuloPeriodo({ dataInicio: "2026-11-10", dataFim: "2026-11-10" }, HOJE)).toBe("10/11");
  });
});
