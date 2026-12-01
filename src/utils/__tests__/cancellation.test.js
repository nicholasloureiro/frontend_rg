import { describe, it, expect } from "vitest";
import {
  cancellationRule,
  cancellationClause,
  contractVersionLabel,
  cancellationDefaults,
  validateCancellation,
  buildCancelPayload,
  multaRetida,
  cancelConfirmLabel,
  pickupDaysText,
  suggestedVoucher,
} from "../cancellation";
import { formatCurrency } from "../format";

const preview = {
  valor_pago: "280.50",
  total_value: "561.00",
  retirada_date: "2026-12-12",
  dias_ate_retirada: 12,
  multa_percentual: 50,
  multa_sugerida: "280.50",
  voucher_sugerido: "0.00",
  voucher_expira_em: "2027-11-30",
};

const base = {
  valorPago: 300,
  reasonId: 4,
  justification: "",
  estorno: 0,
  estornoMethod: "",
  voucher: 150,
  generateVoucher: true,
};

// The fine depends on the contract the order was signed under (50% in the
// current text, 30% in the previous one), so nothing here is hard-coded.
const contratoNovo = {
  id: 2,
  version: 1,
  title: "CONTRATO DE LOCAÇÃO",
  multa_cancelamento_percentual: 50,
  clauses: [
    { titulo: "CLÁUSULA 1ª", texto: "Objeto." },
    { titulo: "CLÁUSULA 2ª", texto: "Prazo." },
    { titulo: "CLÁUSULA 3ª", texto: "Em caso de desistência a menos de 30 dias da retirada, multa de 50%." },
  ],
};
const contratoAnterior = {
  id: 1,
  version: 0,
  title: "CONTRATO DE LOCAÇÃO (anterior)",
  multa_cancelamento_percentual: 30,
  clauses: [
    { titulo: "1", texto: "Objeto." },
    { titulo: "2", texto: "Prazo." },
    { titulo: "3", texto: "Cancelamento: taxa de 30% quando o cliente desiste com menos de 30 dias." },
  ],
};

describe("contractVersionLabel", () => {
  it("names the version and title of the order's own contract", () => {
    expect(contractVersionLabel(contratoNovo)).toBe("Contrato versão 1 · CONTRATO DE LOCAÇÃO");
  });
  it("the pre-system contract (version 0) is named by its title only", () => {
    expect(contractVersionLabel(contratoAnterior)).toBe("CONTRATO DE LOCAÇÃO (anterior)");
  });
  it("without a contract there is no label", () => {
    expect(contractVersionLabel(null)).toBeNull();
  });
});

describe("cancellationClause", () => {
  it("finds the clause that talks about giving up / cancelling", () => {
    expect(cancellationClause(contratoAnterior).texto).toMatch(/30%/);
    expect(cancellationClause(contratoNovo).titulo).toBe("CLÁUSULA 3ª");
  });
  it("returns null when no clause mentions it", () => {
    expect(cancellationClause({ clauses: [{ titulo: "1", texto: "Objeto." }] })).toBeNull();
    expect(cancellationClause(undefined)).toBeNull();
  });
});

describe("cancellationRule", () => {
  it("uses the percent of the order's contract, not a fixed 50%", () => {
    const rule = cancellationRule({ preview: { ...preview, multa_percentual: 30, contrato_versao: 0 }, contract: contratoAnterior });
    expect(rule.text).toBe(
      "CONTRATO DE LOCAÇÃO (anterior): desistência com menos de 30 dias da retirada retém multa de 30% do valor total; o restante vira crédito."
    );
    expect(rule.clause.texto).toMatch(/taxa de 30%/);
  });

  it("with 30 days or more the preview says 0%, but the rule still shows the contract's percent", () => {
    const rule = cancellationRule({ preview: { ...preview, dias_ate_retirada: 40, multa_percentual: 0 }, contract: contratoNovo });
    expect(rule.text).toContain("retém multa de 50% do valor total");
  });

  it("without the contract, the preview's percent and version are enough", () => {
    const rule = cancellationRule({ preview: { ...preview, multa_percentual: 30, contrato_versao: 3 }, contract: null });
    expect(rule.text).toBe(
      "Contrato versão 3: desistência com menos de 30 dias da retirada retém multa de 30% do valor total; o restante vira crédito."
    );
    expect(rule.clause).toBeNull();
  });

  it("with nothing known it does not invent a percent", () => {
    const rule = cancellationRule({ preview: { ...preview, multa_percentual: 0 }, contract: null });
    expect(rule.text).toBe("Valores calculados pela cláusula de cancelamento do contrato desta OS.");
    expect(rule.text).not.toMatch(/%/);
  });
});

describe("cancellationDefaults", () => {
  it("prefills from the preview, parsing API decimals", () => {
    const d = cancellationDefaults(preview);
    expect(d).toMatchObject({
      valorPago: 280.5,
      voucher: 0,
      multaSugerida: 280.5,
      multaPercentual: 50,
      estorno: 0,
      generateVoucher: true,
      hasSuggestion: true,
      diasAteRetirada: 12,
      voucherExpiraEm: "2027-11-30",
    });
  });

  it("without a preview starts from the net paid passed in, voucher = everything paid", () => {
    const d = cancellationDefaults(null, { valorPago: "150,00" });
    expect(d).toMatchObject({ valorPago: 150, voucher: 150, multaSugerida: 0, hasSuggestion: false });
    expect(d.diasAteRetirada).toBeNull();
  });
});

describe("validateCancellation", () => {
  it("admin: accepts a voucher between 0 and paid − estorno", () => {
    expect(validateCancellation(base, { isAdmin: true }).valid).toBe(true);
    expect(validateCancellation({ ...base, voucher: 0 }, { isAdmin: true }).valid).toBe(true);
    expect(validateCancellation({ ...base, voucher: 300 }, { isAdmin: true }).valid).toBe(true);
  });

  it("attendant takes the suggestion as it is: cannot change or drop the voucher", () => {
    const att = { ...base, voucher: 150, suggestedVoucher: 150 };
    expect(validateCancellation(att, { isAdmin: false }).valid).toBe(true);
    expect(validateCancellation({ ...att, voucher: 100 }, { isAdmin: false }).errors.voucher).toBe(
      "Só o administrador pode alterar o valor do voucher."
    );
    expect(validateCancellation({ ...att, generateVoucher: false }, { isAdmin: false }).errors.voucher).toBe(
      "Só o administrador pode dispensar o voucher."
    );
    // Same request from the admin is allowed.
    expect(validateCancellation({ ...att, generateVoucher: false }, { isAdmin: true }).valid).toBe(true);
  });

  it("requires a reason", () => {
    const r = validateCancellation({ ...base, reasonId: "" }, { isAdmin: true });
    expect(r.valid).toBe(false);
    expect(r.errors.reason).toBe("Escolha o motivo do cancelamento.");
  });

  it("rejects a voucher above paid − estorno, naming the cap", () => {
    const r = validateCancellation({ ...base, estorno: 100, estornoMethod: "pix", voucher: 250 }, { isAdmin: true });
    expect(r.valid).toBe(false);
    expect(r.errors.voucher).toBe(`O voucher pode ser no máximo ${formatCurrency(200)} (pago menos estorno).`);
  });

  it("rejects a negative voucher", () => {
    const r = validateCancellation({ ...base, voucher: -1 }, { isAdmin: true });
    expect(r.errors.voucher).toBe("O voucher não pode ser negativo.");
  });

  it("ignores the voucher amount when no voucher is generated", () => {
    const r = validateCancellation({ ...base, voucher: 9999, generateVoucher: false }, { isAdmin: true });
    expect(r.valid).toBe(true);
  });

  it("estorno is admin only", () => {
    const r = validateCancellation({ ...base, estorno: 50, estornoMethod: "pix" }, { isAdmin: false });
    expect(r.errors.estorno).toBe("Só o administrador pode lançar estorno.");
  });

  it("estorno cannot exceed what was paid and needs a method", () => {
    expect(
      validateCancellation({ ...base, estorno: 301, estornoMethod: "pix", voucher: 0 }, { isAdmin: true }).errors.estorno
    ).toBe(`O estorno pode ser no máximo ${formatCurrency(300)}.`);
    expect(
      validateCancellation({ ...base, estorno: 50, voucher: 0 }, { isAdmin: true }).errors.estornoMethod
    ).toBe("Escolha a forma do estorno.");
  });

  it("avoids float noise at the cap (0.1 + 0.2)", () => {
    const r = validateCancellation(
      { ...base, valorPago: 0.3, estorno: 0.1, estornoMethod: "pix", voucher: 0.2 },
      { isAdmin: true }
    );
    expect(r.valid).toBe(true);
  });
});

describe("suggestedVoucher", () => {
  // Backend preview: paid 500, total 600, fine 300 (50%), credit 200.
  const d = cancellationDefaults({
    valor_pago: "500.00",
    total_value: "600.00",
    dias_ate_retirada: 10,
    multa_percentual: 50,
    multa_sugerida: "300.00",
    voucher_sugerido: "200.00",
  });

  it("each real of estorno comes out of the credit, not the fine", () => {
    expect(suggestedVoucher(d, 0)).toBe(200);
    expect(suggestedVoucher(d, 100)).toBe(100);
    expect(multaRetida({ valorPago: 500, estorno: 100, voucher: suggestedVoucher(d, 100), generateVoucher: true })).toBe(300);
  });

  it("never goes negative; a larger estorno eats into the fine", () => {
    expect(suggestedVoucher(d, 400)).toBe(0);
    const r = validateCancellation(
      { valorPago: 500, reasonId: 1, estorno: 400, estornoMethod: "pix", voucher: suggestedVoucher(d, 400), generateVoucher: true },
      { isAdmin: true }
    );
    expect(r.valid).toBe(true);
  });

  it("without a preview the credit is paid − estorno (backend rule)", () => {
    const manual = cancellationDefaults(null, { valorPago: 300 });
    expect(suggestedVoucher(manual, 0.1)).toBe(299.9);
  });
});

describe("buildCancelPayload", () => {
  it("sends reason, voucher_amount and generate_voucher", () => {
    expect(buildCancelPayload({ ...base, justification: "  mudou de cidade " })).toEqual({
      reason_id: 4,
      justification: "mudou de cidade",
      generate_voucher: true,
      voucher_amount: 150,
    });
  });

  it("adds the estorno block only when there is an estorno", () => {
    expect(buildCancelPayload({ ...base, estorno: 100, estornoMethod: "pix", voucher: 50 })).toEqual({
      reason_id: 4,
      generate_voucher: true,
      voucher_amount: 50,
      estorno: { amount: 100, forma_pagamento: "pix" },
    });
  });

  it("omits voucher_amount when no voucher is generated", () => {
    expect(buildCancelPayload({ ...base, generateVoucher: false })).toEqual({
      reason_id: 4,
      generate_voucher: false,
    });
  });
});

describe("multaRetida and labels", () => {
  it("fine retained = paid − estorno − voucher", () => {
    expect(multaRetida({ ...base, estorno: 50, voucher: 100 })).toBe(150);
    expect(multaRetida({ ...base, generateVoucher: false })).toBe(300);
  });

  it("confirm button states the outcome", () => {
    expect(cancelConfirmLabel(12, { ...base })).toBe(`Cancelar OS #12 e gerar voucher de ${formatCurrency(150)}`);
    expect(cancelConfirmLabel(12, { ...base, generateVoucher: false })).toBe("Cancelar OS #12");
    expect(cancelConfirmLabel(12, { ...base, voucher: 0 })).toBe("Cancelar OS #12");
  });

  it("pickup days line", () => {
    expect(pickupDaysText(12)).toBe("Faltam 12 dias para a retirada (menos de 30)");
    expect(pickupDaysText(45)).toBe("Faltam 45 dias para a retirada");
    expect(pickupDaysText(1)).toBe("Falta 1 dia para a retirada (menos de 30)");
    expect(pickupDaysText(0)).toBe("A retirada é hoje");
    expect(pickupDaysText(-3)).toBe("A data de retirada passou há 3 dias");
    expect(pickupDaysText(null)).toBe("OS sem data de retirada");
  });
});

// Round 2: after pickup the API refuses the cancel to non-admins and, for the
// admin, suggests no clause-3 credit (ja_retirada, voucher_sugerido 0). The
// dialog must not tell the admin that "o restante vira crédito".
describe("OS já retirada pelo cliente", () => {
  const retirada = { ...preview, valor_pago: "1083.00", multa_sugerida: "1083.00", voucher_sugerido: "0.00", ja_retirada: true };

  it("a regra explica que não há crédito automático", () => {
    const rule = cancellationRule({ preview: retirada, contract: null });
    expect(rule.text).toBe(
      "O cliente já retirou a roupa: não há crédito automático da cláusula 3. A loja retém o valor pago; informe um voucher só se foi combinado com o cliente."
    );
    expect(rule.text).not.toMatch(/vira crédito/);
  });

  it("os padrões marcam a OS como retirada e sugerem voucher zero", () => {
    expect(cancellationDefaults(retirada)).toMatchObject({ jaRetirada: true, voucher: 0, multaSugerida: 1083 });
    expect(cancellationDefaults(preview).jaRetirada).toBe(false);
  });
});
