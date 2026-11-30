import { describe, it, expect } from "vitest";
import { ticksDeData, ticksY } from "../eixos";

const dias = (n) =>
  Array.from({ length: n }, (_, i) => ({ data: `2026-11-${String(i + 1).padStart(2, "0")}` }));

describe("ticksDeData", () => {
  it("14 pontos → primeiro, +7, último", () => {
    expect(ticksDeData(dias(14), "dia")).toEqual(["2026-11-01", "2026-11-08", "2026-11-14"]);
  });
  it("um ponto", () => {
    expect(ticksDeData(dias(1), "dia")).toEqual(["2026-11-01"]);
  });
  it("não cola o último num tick vizinho", () => {
    expect(ticksDeData(dias(16), "dia")).toEqual(["2026-11-01", "2026-11-08", "2026-11-16"]);
  });
  it("mensal: todos até 12, depois um sim um não", () => {
    const meses = (n) => Array.from({ length: n }, (_, i) => ({ data: `m${i}` }));
    expect(ticksDeData(meses(5), "mes")).toHaveLength(5);
    expect(ticksDeData(meses(14), "mes")).toEqual(["m0", "m2", "m4", "m6", "m8", "m10", "m12"]);
  });
  it("vazio", () => {
    expect(ticksDeData([], "dia")).toEqual([]);
  });
});

describe("ticksY", () => {
  it("0 → [0]", () => {
    expect(ticksY(0)).toEqual([0]);
  });
  it("arredonda para números redondos", () => {
    expect(ticksY(3240)).toEqual([0, 2000, 4000]);
    expect(ticksY(4310)).toEqual([0, 2500, 5000]);
  });
  it("contagens pequenas só inteiros", () => {
    expect(ticksY(1, { inteiro: true })).toEqual([0, 1, 2]);
    expect(ticksY(3, { inteiro: true })).toEqual([0, 2, 4]);
    expect(ticksY(9, { inteiro: true })).toEqual([0, 5, 10]);
  });
});
