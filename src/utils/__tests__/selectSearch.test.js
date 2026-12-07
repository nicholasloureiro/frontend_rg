import { describe, it, expect } from "vitest";
import { rankOptions, initialHighlight, moveHighlight, isTypeaheadKey } from "../selectSearch";
import { PALETO_NUMEROS, SAPATO_NUMEROS, CALCA_AJUSTE_COS, CALCA_CINTURA, withPlaceholder } from "../osSizes";

const labels = (opts) => opts.map((o) => o.label);

describe("rankOptions", () => {
  it("sem busca devolve as opções na ordem original, sem o placeholder vazio", () => {
    const opts = withPlaceholder([{ value: "a", label: "A" }, { value: "b", label: "B" }], "Selecione");
    expect(labels(rankOptions(opts, ""))).toEqual(["A", "B"]);
  });

  it("igual primeiro, depois começa com, depois contém: '52' põe 52 antes de 152", () => {
    const opts = [{ value: "152", label: "152" }, { value: "52", label: "52" }, { value: "520", label: "520" }, { value: "x", label: "1" }];
    expect(labels(rankOptions(opts, "52"))).toEqual(["52", "520", "152"]);
  });

  it("'4' no paletó: 4 primeiro, depois 40..48, depois 14, 34, 54…", () => {
    const ranked = labels(rankOptions(PALETO_NUMEROS, "4"));
    expect(ranked[0]).toBe("4");
    expect(ranked.slice(1, 6)).toEqual(["40", "42", "44", "46", "48"]);
    expect(ranked).toContain("14");
    expect(ranked.indexOf("14")).toBeGreaterThan(ranked.indexOf("48"));
  });

  it("'52' no paletó escolhe 52, nunca outro número", () => {
    expect(rankOptions(PALETO_NUMEROS, "52")[0].label).toBe("52");
  });

  it("'1' no sapato escolhe 1, não 10 nem 21", () => {
    expect(rankOptions(SAPATO_NUMEROS, "1")[0].label).toBe("1");
  });

  it("ignora maiúsculas, acentos e espaços nas pontas", () => {
    expect(rankOptions(CALCA_CINTURA, " ajustavel ")[0].label).toBe("Ajustável");
    expect(rankOptions([{ value: "c", label: "Crédito" }], "CRED")[0].label).toBe("Crédito");
  });

  it("valor igual ao digitado conta como igual (ajuste '+3' tem valor '3')", () => {
    expect(rankOptions(CALCA_AJUSTE_COS, "3")[0].label).toBe("+3");
    expect(rankOptions(CALCA_AJUSTE_COS, "-3")[0].label).toBe("-3");
  });

  it("nada encontrado devolve lista vazia", () => {
    expect(rankOptions(PALETO_NUMEROS, "zz")).toEqual([]);
  });

  it("aceita rótulo numérico ou ausente sem quebrar", () => {
    expect(labels(rankOptions([{ value: 1, label: 1 }, { value: 2 }], "1"))).toEqual([1]);
  });
});

describe("initialHighlight", () => {
  const opts = [{ value: "a", label: "A" }, { value: "b", label: "B" }, { value: "c", label: "C" }];

  it("com busca destaca a melhor (a primeira do ranking)", () => {
    expect(initialHighlight(opts, "b", "x")).toBe(0);
  });

  it("sem busca destaca a opção já escolhida", () => {
    expect(initialHighlight(opts, "", "c")).toBe(2);
  });

  it("sem busca e sem escolha destaca a primeira", () => {
    expect(initialHighlight(opts, "", "")).toBe(0);
  });

  it("lista vazia não destaca nada", () => {
    expect(initialHighlight([], "x", "")).toBe(-1);
  });
});

describe("moveHighlight", () => {
  it("anda e para nas pontas", () => {
    expect(moveHighlight(0, 1, 3)).toBe(1);
    expect(moveHighlight(2, 1, 3)).toBe(2);
    expect(moveHighlight(0, -1, 3)).toBe(0);
    expect(moveHighlight(-1, 1, 3)).toBe(0);
    expect(moveHighlight(0, 1, 0)).toBe(-1);
  });
});

describe("isTypeaheadKey", () => {
  it("um caractere imprimível sem Ctrl/Alt/Meta abre a busca", () => {
    expect(isTypeaheadKey({ key: "5" })).toBe(true);
    expect(isTypeaheadKey({ key: "a" })).toBe(true);
    expect(isTypeaheadKey({ key: "+" })).toBe(true);
  });

  it("teclas de controle, atalhos e espaço não abrem a busca", () => {
    expect(isTypeaheadKey({ key: "Enter" })).toBe(false);
    expect(isTypeaheadKey({ key: "ArrowDown" })).toBe(false);
    expect(isTypeaheadKey({ key: " " })).toBe(false);
    expect(isTypeaheadKey({ key: "c", ctrlKey: true })).toBe(false);
    expect(isTypeaheadKey({ key: "v", metaKey: true })).toBe(false);
    expect(isTypeaheadKey({ key: "x", altKey: true })).toBe(false);
  });
});
