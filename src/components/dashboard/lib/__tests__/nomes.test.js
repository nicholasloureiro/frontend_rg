import { describe, it, expect } from "vitest";
import { abreviarNome, abreviarNomes, nomeCompleto, rotuloCategoria, rotuloFase } from "../nomes";

describe("abreviarNome", () => {
  it("primeiro nome + inicial do último sobrenome, ignorando partículas", () => {
    expect(abreviarNome("MARIA FERNANDA DE SOUZA LIMA")).toBe("Maria L.");
    expect(abreviarNome("joão da silva")).toBe("João S.");
    expect(abreviarNome("Pedro dos")).toBe("Pedro");
  });
  it("nome único e espaços extras", () => {
    expect(abreviarNome("  ana  ")).toBe("Ana");
    expect(abreviarNome("  RUI   MOTA ")).toBe("Rui M.");
  });
  it("vazio vira travessão", () => {
    expect(abreviarNome("")).toBe("—");
    expect(abreviarNome(null)).toBe("—");
  });
});

describe("nomeCompleto", () => {
  it("title case com partículas minúsculas", () => {
    expect(nomeCompleto("MARIA FERNANDA DE SOUZA LIMA")).toBe("Maria Fernanda de Souza Lima");
  });
});

describe("abreviarNomes", () => {
  it("mantém quem não colide", () => {
    expect(abreviarNomes(["Maria Lima", "Paula Souza"])).toEqual(["Maria L.", "Paula S."]);
  });
  it("colisão vira primeiro nome + último sobrenome", () => {
    expect(abreviarNomes(["Maria Lima", "Maria Lopes", "Paula Souza"])).toEqual([
      "Maria Lima",
      "Maria Lopes",
      "Paula S.",
    ]);
  });
  it("colisão dupla vira nome completo", () => {
    expect(abreviarNomes(["Maria Ana Lima", "Maria Bia Lima"])).toEqual([
      "Maria Ana Lima",
      "Maria Bia Lima",
    ]);
  });
});

describe("rotuloCategoria", () => {
  it("frase em caixa normal", () => {
    expect(rotuloCategoria("NÃO INFORMADO")).toBe("Não informado");
    expect(rotuloCategoria("INDICAÇÃO")).toBe("Indicação");
    expect(rotuloCategoria("INDICACAO")).toBe("Indicação");
    expect(rotuloCategoria("PADRINHO")).toBe("Padrinho");
  });
  it("vazio vira Não informado", () => {
    expect(rotuloCategoria(null)).toBe("Não informado");
    expect(rotuloCategoria("  ")).toBe("Não informado");
  });
});

describe("rotuloFase", () => {
  it.each([
    ["PENDENTE", "Pendente"],
    ["EM_PRODUCAO", "Em produção"],
    ["RECUSADA", "Recusada"],
    ["AGUARDANDO_RETIRADA", "Aguardando retirada"],
    ["AGUARDANDO_DEVOLUCAO", "Aguardando devolução"],
    ["FINALIZADO", "Finalizada"],
    ["CANCELADA", "Cancelada"],
    ["QUALQUER", "Outra"],
    [null, "Outra"],
  ])("%s → %s", (fase, rotulo) => {
    expect(rotuloFase(fase)).toBe(rotulo);
  });
});
