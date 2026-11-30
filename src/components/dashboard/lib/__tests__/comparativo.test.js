import { describe, it, expect } from "vitest";
import { calcularDelta, rotuloComparativo } from "../comparativo";

describe("calcularDelta", () => {
  it("acima, abaixo e igual (relativo)", () => {
    expect(calcularDelta(118.2, 100)).toEqual({ direcao: "acima", valor: 18.2, tipo: "rel", texto: "▲ 18,2%" });
    expect(calcularDelta(96, 100)).toMatchObject({ direcao: "abaixo", texto: "▼ 4,0%" });
    expect(calcularDelta(100.01, 100)).toMatchObject({ direcao: "igual", texto: "= 0,0%" });
  });
  it("base zero não tem comparação", () => {
    expect(calcularDelta(50, 0)).toEqual({ semBase: true });
  });
  it("pontos percentuais para conversão", () => {
    expect(calcularDelta(57.1, 53.9, "pp")).toMatchObject({ direcao: "acima", texto: "▲ 3,2 p.p." });
    expect(calcularDelta(40, 0, "pp")).toMatchObject({ direcao: "acima", texto: "▲ 40,0 p.p." });
  });
  it("sem dado não inventa número", () => {
    expect(calcularDelta(10, null)).toBeNull();
    expect(calcularDelta(undefined, 10)).toBeNull();
    expect(calcularDelta(null, 10, "pp")).toBeNull();
  });
});

describe("rotuloComparativo", () => {
  // Sábado and domingo are masculine: "últimos 4 domingos".
  const dias = [
    ["2026-11-29", "últimos 4 domingos"],
    ["2026-11-30", "últimas 4 segundas"],
    ["2026-12-01", "últimas 4 terças"],
    ["2026-12-02", "últimas 4 quartas"],
    ["2026-12-03", "últimas 4 quintas"],
    ["2026-12-04", "últimas 4 sextas"],
    ["2026-12-05", "últimos 4 sábados"],
  ];
  it.each(dias)("%s usa %s", (data, trecho) => {
    expect(rotuloComparativo({ tipo: "media_mesmo_dia_semana", dias_base: 4 }, data, data)).toBe(
      `vs média dos ${trecho}`.replace("dos últimas", "das últimas"),
    );
  });
  it("período anterior", () => {
    expect(rotuloComparativo({ tipo: "periodo_anterior", dias_base: 7 }, "2026-11-24", "2026-11-30")).toBe(
      "vs 7 dias anteriores",
    );
    expect(rotuloComparativo({ tipo: "periodo_anterior" }, "2026-11-01", "2026-11-30")).toBe(
      "vs 30 dias anteriores",
    );
  });
  it("sem comparativo → null", () => {
    expect(rotuloComparativo(null, "2026-11-30", "2026-11-30")).toBeNull();
    expect(rotuloComparativo({}, "2026-11-30", "2026-11-30")).toBeNull();
  });
});
