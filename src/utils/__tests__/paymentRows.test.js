import { describe, it, expect } from "vitest";
import {
  emptyPaymentRow,
  initialPaymentRows,
  toApiPayments,
  validatePaymentRows,
  paymentSummary,
  voucherBalance,
  isVoucherExpired,
  applyVoucherToRow,
  voucherRowTarget,
} from "../paymentRows";
import { formatCurrency } from "../format";

const row = (attrs) => ({ ...emptyPaymentRow(), ...attrs });
const NOW = new Date("2026-11-30T15:00:00-03:00");

describe("initialPaymentRows", () => {
  it("prefills one row with the remaining amount (K19)", () => {
    expect(initialPaymentRows(404.5)).toEqual([row({ valor: "404,50" })]);
    expect(initialPaymentRows(0)).toEqual([row({})]);
  });
});

describe("toApiPayments", () => {
  it("maps rows to the API shape, parcelas only for crédito, voucher_id only for voucher", () => {
    expect(
      toApiPayments([
        row({ valor: "150", forma: "pix", parcelas: 3 }),
        row({ valor: "1.234,56", forma: "credito", parcelas: 3 }),
        row({ valor: "50,5", forma: "voucher", voucher_id: 7, parcelas: 2 }),
      ])
    ).toEqual([
      { amount: 150, forma_pagamento: "pix" },
      { amount: 1234.56, forma_pagamento: "credito", parcelas: 3 },
      { amount: 50.5, forma_pagamento: "voucher", voucher_id: 7 },
    ]);
  });

  it("drops rows left completely empty", () => {
    expect(toApiPayments([row({}), row({ valor: "10", forma: "dinheiro" })])).toEqual([
      { amount: 10, forma_pagamento: "dinheiro" },
    ]);
  });

  it("crédito defaults to 1x", () => {
    expect(toApiPayments([row({ valor: "10", forma: "credito", parcelas: "" })])).toEqual([
      { amount: 10, forma_pagamento: "credito", parcelas: 1 },
    ]);
  });
});

describe("validatePaymentRows", () => {
  it("accepts complete rows", () => {
    expect(validatePaymentRows([row({ valor: "10", forma: "pix" })]).valid).toBe(true);
  });

  it("each started row needs a method and a positive amount", () => {
    const r = validatePaymentRows([row({ valor: "10" }), row({ forma: "pix" })]);
    expect(r.valid).toBe(false);
    expect(r.rowErrors[0]).toEqual({ forma: "Escolha a forma de pagamento." });
    expect(r.rowErrors[1]).toEqual({ valor: "Informe o valor." });
  });

  it("voucher rows need a voucher and stay within its balance", () => {
    expect(validatePaymentRows([row({ valor: "10", forma: "voucher" })]).rowErrors[0]).toEqual({
      voucher: "Escolha o voucher do cliente.",
    });
    const r = validatePaymentRows([
      row({ valor: "120", forma: "voucher", voucher_id: 3, voucher: { code: "V-3", balance: "100.00" } }),
    ]);
    expect(r.rowErrors[0]).toEqual({ valor: `O voucher V-3 tem saldo de ${formatCurrency(100)}.` });
  });

  it("two rows on the same voucher are capped by its balance together", () => {
    const v = { code: "V-3", balance: "100.00" };
    const r = validatePaymentRows([
      row({ valor: "60", forma: "voucher", voucher_id: 3, voucher: v }),
      row({ valor: "60", forma: "voucher", voucher_id: 3, voucher: v }),
      row({ valor: "10", forma: "pix" }),
    ]);
    const msg = `O voucher V-3 tem saldo de ${formatCurrency(100)}; as linhas com ele somam ${formatCurrency(120)}.`;
    expect(r.rowErrors[0]).toEqual({ valor: msg });
    expect(r.rowErrors[1]).toEqual({ valor: msg });
    expect(r.rowErrors[2]).toEqual({});
    expect(r.valid).toBe(false);
    expect(
      validatePaymentRows([
        row({ valor: "40", forma: "voucher", voucher_id: 3, voucher: v }),
        row({ valor: "60", forma: "voucher", voucher_id: 3, voucher: v }),
      ]).valid
    ).toBe(true);
  });

  it("parcelas between 1 and 12 for crédito", () => {
    expect(validatePaymentRows([row({ valor: "10", forma: "credito", parcelas: 13 })]).rowErrors[0]).toEqual({
      parcelas: "Parcelas de 1x a 12x.",
    });
  });

  it("mustEqual: the total has to close, saying how much is missing or over", () => {
    const rows = [row({ valor: "304,50", forma: "dinheiro" })];
    expect(validatePaymentRows(rows, { mustEqual: 404.5 }).totalError).toBe(`Falta ${formatCurrency(100)}.`);
    expect(validatePaymentRows(rows, { mustEqual: 300 }).totalError).toBe(`Passou ${formatCurrency(4.5)} do valor.`);
    expect(validatePaymentRows(rows, { mustEqual: 304.5 }).valid).toBe(true);
  });

  it("without rows and nothing to pay it is valid; with something to pay it is not", () => {
    expect(validatePaymentRows([row({})]).valid).toBe(true);
    expect(validatePaymentRows([row({})], { mustEqual: 10 }).valid).toBe(false);
  });
});

describe("paymentSummary (K33)", () => {
  it("shows remaining, informed and missing", () => {
    expect(paymentSummary([row({ valor: "304,50", forma: "dinheiro" })], 404.5)).toEqual({
      restante: 404.5,
      informado: 304.5,
      falta: 100,
      excesso: 0,
    });
    expect(paymentSummary([row({ valor: "500" })], 404.5)).toMatchObject({ falta: 0, excesso: 95.5 });
  });
});

describe("vouchers", () => {
  it("reads balance and expiry from either naming", () => {
    expect(voucherBalance({ balance: "80.00" })).toBe(80);
    expect(voucherBalance({ saldo: "12,50" })).toBe(12.5);
    expect(isVoucherExpired({ expires_at: "2026-11-29" }, NOW)).toBe(true);
    expect(isVoucherExpired({ validade: "2026-11-30" }, NOW)).toBe(false);
    expect(isVoucherExpired({ expires_at: null }, NOW)).toBe(false);
    expect(isVoucherExpired({ status: "EXPIRADO" }, NOW)).toBe(true);
  });

  it("picking a voucher caps the row at its balance", () => {
    const v = { id: 3, code: "V-3", balance: "100.00" };
    expect(applyVoucherToRow(row({ valor: "150", forma: "voucher" }), v, 150)).toMatchObject({
      valor: "100,00",
      voucher_id: 3,
      voucher: { code: "V-3", balance: 100 },
    });
    expect(applyVoucherToRow(row({ valor: "", forma: "voucher" }), v, 40)).toMatchObject({ valor: "40,00" });
  });

  it("starts at the voucher balance when the dialog has no remaining amount to aim at", () => {
    const v = { id: 4, code: "V-4", balance: "100.00" };
    expect(applyVoucherToRow(row({ valor: "", forma: "voucher" }), v, 0)).toMatchObject({ valor: "100,00" });
  });

  it("aims a voucher row at what is still owed when the dialog only knows the order's balance", () => {
    const rows = [row({ valor: "50", forma: "pix" }), row({ valor: "", forma: "voucher" })];
    expect(voucherRowTarget(rows, 1, { summary: null, target: 170 })).toBe(120);
    expect(voucherRowTarget(rows, 1, { summary: null, target: null })).toBe(0);
    expect(voucherRowTarget(rows, 1, { summary: { falta: 30 }, target: 170 })).toBe(30);
  });
});
