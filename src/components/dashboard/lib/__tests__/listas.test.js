import { describe, it, expect } from "vitest";
import { ordenarComFixosNoFim, dobrarCauda, temEmpateNoTopo, indiceDestaque } from "../listas";

const r = (rotulo, valor, extra = {}) => ({ rotulo, valor, ...extra });

describe("ordenarComFixosNoFim", () => {
  it("maior primeiro, fixos no fim na ordem dada", () => {
    const out = ordenarComFixosNoFim(
      [r("Outros", 9), r("Preço", 5), r("Sem motivo informado", 7), r("Data", 6), r("Não informado", 8)],
      "valor",
    );
    expect(out.map((x) => x.rotulo)).toEqual(["Data", "Preço", "Não informado", "Sem motivo informado", "Outros"]);
  });
  it("empates estáveis", () => {
    const out = ordenarComFixosNoFim([r("B", 2), r("A", 2), r("C", 3)], "valor");
    expect(out.map((x) => x.rotulo)).toEqual(["C", "B", "A"]);
  });
});

describe("dobrarCauda", () => {
  it("até o máximo não muda", () => {
    const rows = [r("A", 3), r("B", 2)];
    expect(dobrarCauda(rows, 6)).toEqual(rows);
  });
  it("acima do máximo dobra em Outros somando", () => {
    const rows = [
      r("A", 6, { percentual: 30 }),
      r("B", 5, { percentual: 25 }),
      r("C", 4, { percentual: 20 }),
      r("D", 3, { percentual: 15 }),
      r("E", 2, { percentual: 10 }),
    ];
    const out = dobrarCauda(rows, 3);
    expect(out).toHaveLength(3);
    expect(out[2]).toMatchObject({ rotulo: "Outros (3 itens)", valor: 9, percentual: 45, outros: true });
  });
});

describe("temEmpateNoTopo / indiceDestaque", () => {
  it("empate", () => {
    expect(temEmpateNoTopo([r("A", 2), r("B", 2)], "valor")).toBe(true);
    expect(temEmpateNoTopo([r("A", 3), r("B", 2)], "valor")).toBe(false);
    expect(temEmpateNoTopo([r("A", 3)], "valor")).toBe(false);
    expect(temEmpateNoTopo([], "valor")).toBe(false);
  });
  it("destaque só no topo único e com valor", () => {
    expect(indiceDestaque([r("A", 3), r("B", 2)], "valor")).toBe(0);
    expect(indiceDestaque([r("A", 2), r("B", 2)], "valor")).toBe(-1);
    expect(indiceDestaque([r("A", 0)], "valor")).toBe(-1);
    expect(indiceDestaque([r("Não informado", 5), r("B", 1)], "valor")).toBe(-1);
    expect(indiceDestaque([r("A", 1)], "valor")).toBe(0);
    expect(indiceDestaque([], "valor")).toBe(-1);
  });
});
