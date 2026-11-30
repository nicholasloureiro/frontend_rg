import { describe, it, expect } from "vitest";
import { classifyPlanilhaRow, PLANILHA_ROW_KINDS, planilhaFormaLabel, planilhaRecordsCaption } from "../planilhaRows";

describe("classifyPlanilhaRow", () => {
  it("marks payment-only rows as pagamento_avulso, from the new flag or the legacy VIRTUAL phase", () => {
    expect(classifyPlanilhaRow({ is_payment_only: true, fechamento: "SIM" })).toBe("pagamento_avulso");
    expect(classifyPlanilhaRow({ fase: "VIRTUAL", fechamento: "" })).toBe("pagamento_avulso");
  });

  it("lets a cancelled order win over SIM", () => {
    expect(classifyPlanilhaRow({ cancelada: true, fechamento: "SIM" })).toBe("cancelada");
    expect(classifyPlanilhaRow({ fase: "CANCELADA", fechamento: "SIM" })).toBe("cancelada");
  });

  it("maps SIM, NÃO and empty fechamento", () => {
    expect(classifyPlanilhaRow({ fechamento: "SIM" })).toBe("fechada");
    expect(classifyPlanilhaRow({ fechamento: "NÃO" })).toBe("nao_fechada");
    expect(classifyPlanilhaRow({ fechamento: "NAO" })).toBe("nao_fechada");
    expect(classifyPlanilhaRow({ fechamento: "" })).toBe("pendente");
    expect(classifyPlanilhaRow({})).toBe("pendente");
  });

  it("never crashes on a missing row", () => {
    expect(classifyPlanilhaRow(null)).toBe("pendente");
  });

  it("describes every kind with a pt-BR label for the legend", () => {
    expect(Object.keys(PLANILHA_ROW_KINDS)).toEqual(["fechada", "nao_fechada", "pendente", "pagamento_avulso", "cancelada"]);
    expect(PLANILHA_ROW_KINDS.pagamento_avulso.label).toBe("Pagamento avulso");
  });
});

describe("planilhaFormaLabel", () => {
  it("labels canonical and legacy methods, with installments for crédito", () => {
    expect(planilhaFormaLabel({ forma_pgto: "credito", parcelas: 3 })).toBe("Crédito 3x");
    expect(planilhaFormaLabel({ forma_pgto: "PIX, dinheiro" })).toBe("Pix + Dinheiro");
    expect(planilhaFormaLabel({ forma_pgto: "" })).toBe("—");
  });
});

describe("planilhaRecordsCaption", () => {
  it("explains why the row count differs from the OS count", () => {
    expect(planilhaRecordsCaption(15, { total_os: 13, total_lancamentos_avulsos: 2 })).toBe("15 linhas (13 OS + 2 lançamentos avulsos)");
    expect(planilhaRecordsCaption(1, { total_os: 1, total_lancamentos_avulsos: 0 })).toBe("1 linha");
    expect(planilhaRecordsCaption(4, {})).toBe("4 linhas");
  });
});
