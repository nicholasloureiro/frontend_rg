import { describe, it, expect } from "vitest";
import {
  formatBRL,
  formatBRLCompacto,
  formatPct,
  formatPP,
  formatInt,
  formatDataCurta,
  formatDataSemana,
  formatDataLonga,
} from "../formatos";

// Intl puts a non-breaking space after "R$"; comparing with plain spaces keeps
// the expectations readable.
const sp = (s) => s.replace(/\u00a0/g, " ");

describe("formatBRL", () => {
  it("formata em reais pt-BR", () => {
    expect(sp(formatBRL(1234.56))).toBe("R$ 1.234,56");
    expect(sp(formatBRL(0))).toBe("R$ 0,00");
    expect(sp(formatBRL(-50))).toBe("-R$ 50,00");
  });
  it("aceita o decimal da API em texto", () => {
    expect(sp(formatBRL("150.00"))).toBe("R$ 150,00");
  });
  it("devolve travessão quando não há número", () => {
    expect(formatBRL(null)).toBe("—");
    expect(formatBRL(undefined)).toBe("—");
    expect(formatBRL(NaN)).toBe("—");
    expect(formatBRL("")).toBe("—");
  });
});

describe("formatBRLCompacto", () => {
  it("usa mil sem centavos", () => {
    expect(formatBRLCompacto(0)).toBe("R$ 0");
    expect(formatBRLCompacto(500)).toBe("R$ 500");
    expect(formatBRLCompacto(2000)).toBe("R$ 2 mil");
    expect(formatBRLCompacto(12500)).toBe("R$ 12,5 mil");
    expect(formatBRLCompacto(1500000)).toBe("R$ 1,5 mi");
  });
});

describe("formatPct / formatPP", () => {
  it("uma casa, vírgula, sem espaço", () => {
    expect(formatPct(59.52)).toBe("59,5%");
    expect(formatPct(0)).toBe("0,0%");
    expect(formatPct(null)).toBe("—");
    expect(formatPP(3.24)).toBe("3,2 p.p.");
  });
});

describe("formatInt", () => {
  it("separador de milhar", () => {
    expect(formatInt(1204)).toBe("1.204");
    expect(formatInt(0)).toBe("0");
    expect(formatInt(undefined)).toBe("—");
  });
});

describe("datas", () => {
  it("dd/MM e com dia da semana", () => {
    expect(formatDataCurta("2026-11-30")).toBe("30/11");
    expect(formatDataSemana("2026-11-30")).toBe("seg., 30/11");
    expect(formatDataSemana("2026-11-29")).toBe("dom., 29/11");
    expect(formatDataSemana("2026-11-28")).toBe("sáb., 28/11");
    expect(formatDataLonga("2026-11-30")).toBe("seg., 30/11/2026");
    expect(formatDataCurta("lixo")).toBe("—");
  });
});
