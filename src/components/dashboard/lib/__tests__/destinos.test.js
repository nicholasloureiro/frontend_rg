import { describe, it, expect } from "vitest";
import { abaDoAtraso, abaDoHoje, abaDaOsDoDia, linkDaOs } from "../destinos";

describe("aba onde a OS do painel está", () => {
  it("atraso: devolução atrasada vive em Atrasadas; retirada atrasada, em Aguardando retirada", () => {
    expect(abaDoAtraso({ id: 1, tipo: "devolucao" })).toBe("ATRASADO");
    expect(abaDoAtraso({ id: 2, tipo: "retirada" })).toBe("AGUARDANDO_RETIRADA");
    expect(abaDoAtraso({ id: 3, tipo: "prova" })).toBe(null);
  });

  it("hoje: a fase da OS decide quando vem no item", () => {
    expect(abaDoHoje({ id: 1, tipo: "prova", fase: "PENDENTE" })).toBe("PENDENTE");
    expect(abaDoHoje({ id: 1, tipo: "retirada", phase: "EM_PRODUCAO" })).toBe("EM_PRODUCAO");
  });

  it("hoje sem fase no item: devolução de hoje está no prazo, retirada aguarda retirada, prova está em produção", () => {
    expect(abaDoHoje({ id: 1, tipo: "devolucao" })).toBe("AGUARDANDO_DEVOLUCAO");
    expect(abaDoHoje({ id: 1, tipo: "retirada" })).toBe("AGUARDANDO_RETIRADA");
    expect(abaDoHoje({ id: 1, tipo: "prova" })).toBe("EM_PRODUCAO");
  });

  it("OS do dia: a fase da linha é a aba; fase desconhecida não tem aba", () => {
    expect(abaDaOsDoDia({ id: 1, fase: "FINALIZADO" })).toBe("FINALIZADO");
    expect(abaDaOsDoDia({ id: 1, fase: "OUTRA" })).toBe(null);
  });

  it("link mostra o card na aba; sem aba, abre a OS", () => {
    expect(linkDaOs("ATRASADO", 31)).toBe("/ordens?aba=ATRASADO&os=31");
    expect(linkDaOs(null, 31)).toBe("/ordens/31");
  });
});
