import { describe, it, expect } from "vitest";
import fixture from "./fixtures/aluguel-completo.json";
import {
  wizardJump,
  correctionSavesAsDraft,
  isAdminUser,
  orderPhase,
  canEdit,
  isContractOutdated,
  contractItemLines,
  contractPaymentLines,
} from "../contractView";

const admin = { person: { person_type: { type: "ADMINISTRADOR" } } };
const attendant = { person: { person_type: { type: "ATENDENTE" } } };

describe("isAdminUser", () => {
  it("reads person.person_type.type", () => {
    expect(isAdminUser(admin)).toBe(true);
    expect(isAdminUser(attendant)).toBe(false);
    expect(isAdminUser(null)).toBe(false);
  });
});

describe("orderPhase", () => {
  it("uses the phase when sent, else derives it from the closing dates", () => {
    expect(orderPhase({ phase: "PENDENTE", data_finalizado: "2026-01-01" })).toBe("PENDENTE");
    expect(orderPhase({ data_cancelamento: "2026-11-01" })).toBe("CANCELADA");
    expect(orderPhase({ data_recusa: "2026-11-01" })).toBe("RECUSADA");
    expect(orderPhase({ data_finalizado: "2026-11-01" })).toBe("FINALIZADO");
    expect(orderPhase({})).toBeNull();
  });
});

describe("canEdit", () => {
  it("admins always", () => {
    for (const phase of ["PENDENTE", "FINALIZADO", "RECUSADA", "CANCELADA"]) {
      expect(canEdit({ phase }, admin)).toBe(true);
    }
  });

  it("others not on FINALIZADO / RECUSADA / CANCELADA", () => {
    expect(canEdit({ phase: "AGUARDANDO_RETIRADA" }, attendant)).toBe(true);
    expect(canEdit({ phase: "FINALIZADO" }, attendant)).toBe(false);
    expect(canEdit({ data_recusa: "2026-11-01" }, attendant)).toBe(false);
    expect(canEdit({ phase: "CANCELADA" }, attendant)).toBe(false);
    expect(canEdit({}, attendant)).toBe(true);
  });
});

describe("isContractOutdated", () => {
  it("only when the order's version is older than the current one", () => {
    expect(isContractOutdated({ version: 1 }, { version: 2 })).toBe(true);
    expect(isContractOutdated({ version: 2 }, { version: 2 })).toBe(false);
    expect(isContractOutdated(null, { version: 2 })).toBe(false);
    expect(isContractOutdated({ version: 1 }, null)).toBe(false);
  });
});

describe("contractItemLines", () => {
  it("numbers suit pieces ('Paletó 1'), names accessories, keeps descrição", () => {
    const lines = contractItemLines(fixture);
    expect(lines[0]).toEqual({ key: "paleto-0", label: "Paletó 1", text: "Nº 50 · Cor Preto · Manga 62 · lapela de cetim" });
    expect(lines[1].label).toBe("Camisa 1");
    expect(lines[2]).toEqual({ key: "calca-0", label: "Calça 1", text: "Nº 44 · Cor Preto · Cós 88 · Comprimento 104 · barra italiana" });
    expect(lines.find((l) => l.label === "Cinto")).toEqual({ key: "cinto-0", label: "Cinto", text: "Nº 90 · Cor Preto · fivela prata" });
    expect(lines.find((l) => l.label === "Passante").text).toBe("Cor Vinho · cetim · com extensor");
  });

  it("two suits → Paletó 1 and Paletó 2; sold items flagged", () => {
    const order = { ordem_servico: { itens: [{ tipo: "paleto", numero: "50" }, { tipo: "paleto", numero: "52", venda: true }], acessorios: [] } };
    expect(contractItemLines(order).map((l) => [l.label, l.text])).toEqual([
      ["Paletó 1", "Nº 50"],
      ["Paletó 2", "Nº 52 · venda"],
    ]);
  });
});

describe("contractPaymentLines", () => {
  it("one line per payment with the method label incl. installments", () => {
    const order = {
      ordem_servico: {
        pagamento: {
          payment_details: [
            { id: "a", tipo: "sinal", amount: 150, forma_pagamento: "pix", data: "2026-11-20T14:03:00-03:00" },
            { id: "b", tipo: "restante", amount: "300.00", forma_pagamento: "credito", parcelas: 3, data: "2026-12-10T00:00:00-03:00" },
          ],
        },
      },
    };
    expect(contractPaymentLines(order)).toEqual([
      { key: "a", tipo: "Sinal", forma: "Pix", amount: 150, date: "20/11/2026" },
      { key: "b", tipo: "Restante", forma: "Crédito 3x", amount: 300, date: "10/12/2026" },
    ]);
  });
});

describe("wizardJump", () => {
  it("abre a etapa que guarda o dado e lembra de voltar ao contrato", () => {
    expect(wizardJump("?etapa=cliente&voltar=contrato")).toEqual({ step: 0, backToContract: true });
    expect(wizardJump("?etapa=itens&voltar=contrato")).toEqual({ step: 1, backToContract: true });
    expect(wizardJump("?etapa=pagamento")).toEqual({ step: 5, backToContract: false });
  });

  it("sem etapa (ou desconhecida) começa do início", () => {
    expect(wizardJump("")).toEqual({ step: 0, backToContract: false });
    expect(wizardJump("?etapa=xpto&voltar=contrato")).toEqual({ step: 0, backToContract: true });
  });
});

describe("correctionSavesAsDraft", () => {
  it("OS pendente corrigida pelo contrato salva como rascunho: não vai para produção sem Finalizar", () => {
    expect(correctionSavesAsDraft({ production_date: null }, "PENDENTE")).toBe(true);
    expect(correctionSavesAsDraft({ production_date: null }, undefined)).toBe(true);
  });

  it("já produzida ou fechada salva de vez (o backend não muda a fase)", () => {
    expect(correctionSavesAsDraft({ data_finalizado: "2026-11-20" }, undefined)).toBe(false);
    expect(correctionSavesAsDraft({}, "EM_PRODUCAO")).toBe(false);
    expect(correctionSavesAsDraft({}, "AGUARDANDO_RETIRADA")).toBe(false);
    expect(correctionSavesAsDraft({}, "CANCELADA")).toBe(false);
  });

  it("sem a fase da lista, data de produção não basta: OS recusada e voltada para pendentes mantém a data", () => {
    expect(correctionSavesAsDraft({ production_date: "2026-11-10" }, undefined)).toBe(true);
    expect(correctionSavesAsDraft({ production_date: "2026-11-10" }, null)).toBe(true);
  });

  it("venda em produção salva como rascunho: o salvamento estrito a mandaria para aguardando retirada", () => {
    expect(correctionSavesAsDraft({}, "EM_PRODUCAO", { sale: true })).toBe(true);
    expect(correctionSavesAsDraft({}, "AGUARDANDO_RETIRADA", { sale: true })).toBe(false);
  });
});
