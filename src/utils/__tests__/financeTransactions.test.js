import { describe, it, expect } from "vitest";
import { buildPaymentEntryPatch, transactionKey, methodCards, entryDateParts, normalizeFinanceSummary, shiftEntryDay, methodFromParam, heroFigures } from "../financeTransactions";

const tx = { entry_id: "e1", amount: 140.25, payment_method: "pix", parcelas: null, date: "2026-11-30", time: "14:05" };

describe("entryDateParts", () => {
  it("reads the date and time the finance API sends", () => {
    expect(entryDateParts(tx)).toEqual({ date: "2026-11-30", time: "14:05" });
    expect(entryDateParts({ date: "2026-11-30T09:07:00-03:00", time: null })).toEqual({ date: "2026-11-30", time: "" });
    expect(entryDateParts({ date: "2026-11-30", time: "09:07:33" })).toEqual({ date: "2026-11-30", time: "09:07" });
  });
});

describe("buildPaymentEntryPatch", () => {
  it("sends nothing when nothing changed, so the stored time survives", () => {
    expect(buildPaymentEntryPatch(tx, { amount: "140,25", forma: "pix", parcelas: "", date: "2026-11-30", time: "14:05" })).toEqual({});
  });

  it("sends only the amount when only the amount changed", () => {
    expect(buildPaymentEntryPatch(tx, { amount: "150", forma: "pix", parcelas: "", date: "2026-11-30", time: "14:05" })).toEqual({ amount: 150 });
  });

  it("sends a canonical lowercase method and installments only for crédito", () => {
    expect(buildPaymentEntryPatch(tx, { amount: "140.25", forma: "CREDITO", parcelas: "3", date: "2026-11-30", time: "14:05" })).toEqual({
      forma_pagamento: "credito",
      parcelas: 3,
    });
    expect(buildPaymentEntryPatch({ ...tx, payment_method: "credito", parcelas: 3 }, { amount: "140.25", forma: "credito", parcelas: "3", date: "2026-11-30", time: "14:05" })).toEqual({});
    expect(buildPaymentEntryPatch({ ...tx, payment_method: "credito", parcelas: 3 }, { amount: "140.25", forma: "credito", parcelas: "6", date: "2026-11-30", time: "14:05" })).toEqual({ parcelas: 6 });
    expect(buildPaymentEntryPatch({ ...tx, payment_method: "credito", parcelas: 3 }, { amount: "140.25", forma: "debito", parcelas: "3", date: "2026-11-30", time: "14:05" })).toEqual({ forma_pagamento: "debito" });
  });

  it("sends date and time together as São Paulo wall clock when either changed", () => {
    expect(buildPaymentEntryPatch(tx, { amount: "140.25", forma: "pix", parcelas: "", date: "2026-11-29", time: "14:05" })).toEqual({ data: "2026-11-29T14:05:00" });
    expect(buildPaymentEntryPatch(tx, { amount: "140.25", forma: "pix", parcelas: "", date: "2026-11-30", time: "16:00" })).toEqual({ data: "2026-11-30T16:00:00" });
  });

  it("sends a date-only value when the time is cleared or was never known", () => {
    expect(buildPaymentEntryPatch({ ...tx, time: null }, { amount: "140.25", forma: "pix", parcelas: "", date: "2026-11-28", time: "" })).toEqual({ data: "2026-11-28" });
  });

  it("compares amounts in cents so 0.1+0.2 noise is not a change", () => {
    expect(buildPaymentEntryPatch({ ...tx, amount: 0.30000000000000004 }, { amount: "0,30", forma: "pix", parcelas: "", date: "2026-11-30", time: "14:05" })).toEqual({});
  });
});

describe("transactionKey", () => {
  it("uses entry_id when present", () => {
    expect(transactionKey({ entry_id: "abc", order_id: 1 }, 0)).toBe("e:abc");
  });

  it("builds a unique key for legacy rows that share order, date and type", () => {
    const a = { order_id: 7, transaction_type: "sinal", date: "2026-11-30", amount: 10 };
    const b = { order_id: 7, transaction_type: "sinal", date: "2026-11-30", amount: 10 };
    expect(transactionKey(a, 0)).not.toBe(transactionKey(b, 1));
    expect(transactionKey(a, 0)).toBe(transactionKey({ ...a }, 0));
  });
});

describe("methodCards", () => {
  it("merges legacy spellings, drops voucher and computes shares over the card sum", () => {
    const cards = methodCards({ PIX: "100", pix: 50, credito: 50, voucher: 80 });
    expect(cards.map((c) => c.key)).toEqual(["pix", "credito"]);
    expect(cards[0]).toMatchObject({ key: "pix", label: "Pix", amount: 150, percent: 75 });
    expect(cards[1].percent).toBe(25);
  });

  it("returns an empty list for missing totals", () => {
    expect(methodCards(undefined)).toEqual([]);
    expect(methodCards({ pix: 0 })).toEqual([{ key: "pix", label: "Pix", amount: 0, percent: 0 }]);
  });
});

// The production backend still runs the old ledger: no applied_filters, no
// parcelas, `time` cut from the stored ISO text (UTC for most entries) and a
// total_amount that still counts vouchers.
describe("normalizeFinanceSummary", () => {
  const oldPayload = {
    total_transactions: 3,
    total_amount: "380.00",
    totals_by_method: { pix: "200", VOUCHER: "80", dinheiro: "100" },
    transactions: [{ entry_id: "a", amount: "200.00", payment_method: "pix", date: "2026-11-30", time: "23:10:17" }],
  };

  it("old backend: no filter, no time column, voucher taken out of the cash total", () => {
    const s = normalizeFinanceSummary(oldPayload);
    expect(s.ledgerV2).toBe(false);
    expect(s.total_voucher).toBe(80);
    expect(s.total_amount).toBe(300);
    expect(s.transactions[0].amount).toBe(200);
    expect(s.applied_method).toBeUndefined();
  });

  it("new backend: trusts total_amount and total_voucher as sent", () => {
    const s = normalizeFinanceSummary({
      ...oldPayload,
      total_amount: "300.00",
      total_voucher: "80.00",
      applied_filters: { start_date: "2026-11-30", end_date: "2026-11-30", payment_method: null },
    });
    expect(s.ledgerV2).toBe(true);
    expect(s.total_amount).toBe(300);
    expect(s.total_voucher).toBe(80);
  });

  it("echoes the method the server applied", () => {
    expect(normalizeFinanceSummary({ ...oldPayload, applied_filters: { payment_method: "pix" } }).applied_method).toBe("pix");
  });
});

describe("shiftEntryDay", () => {
  it("keeps the stored time and offset, only the day changes", () => {
    expect(shiftEntryDay("2026-11-30T23:10:17+00:00", "2026-11-29")).toBe("2026-11-29T23:10:17+00:00");
    expect(shiftEntryDay("2026-11-30T14:05:00.123456-03:00", "2026-11-28")).toBe("2026-11-28T14:05:00.123456-03:00");
  });

  it("a date-only entry stays date-only; unreadable text falls back to the day", () => {
    expect(shiftEntryDay("2026-11-30", "2026-11-29")).toBe("2026-11-29");
    expect(shiftEntryDay(null, "2026-11-29")).toBe("2026-11-29");
    expect(shiftEntryDay("ontem", "2026-11-29")).toBe("2026-11-29");
  });
});

describe("buildPaymentEntryPatch on the old ledger", () => {
  const legacy = { entry_id: "e1", amount: 200, payment_method: "PIX", date: "2026-11-30", time: "23:10:17" };
  const opts = { legacyLedger: true };

  it("an amount-only edit never sends data, so the stored datetime is kept", () => {
    expect(buildPaymentEntryPatch(legacy, { amount: "210", forma: "pix", date: "2026-11-30" }, opts)).toEqual({ amount: 210 });
  });

  it("never sends parcelas (the old server drops them silently)", () => {
    expect(buildPaymentEntryPatch(legacy, { amount: "200", forma: "credito", parcelas: "3", date: "2026-11-30" }, opts)).toEqual({ forma_pagamento: "credito" });
  });

  it("a new day keeps the stored time when the raw entry is known", () => {
    expect(
      buildPaymentEntryPatch(legacy, { amount: "200", forma: "pix", date: "2026-11-29" }, { ...opts, rawData: "2026-11-30T23:10:17+00:00" })
    ).toEqual({ data: "2026-11-29T23:10:17+00:00" });
  });
});

describe("methodFromParam", () => {
  it("aceita só uma forma que o filtro conhece", () => {
    expect(methodFromParam("pix")).toBe("pix");
    expect(methodFromParam("PIX")).toBe("pix");
    expect(methodFromParam("voucher")).toBe("voucher");
    expect(methodFromParam("link")).toBe("link");
  });

  it("valor vazio ou estranho na URL vira 'todas'", () => {
    expect(methodFromParam(null)).toBe("");
    expect(methodFromParam("")).toBe("");
    expect(methodFromParam("bitcoin")).toBe("");
  });
});

describe("heroFigures", () => {
  const base = { total_amount: 300, total_voucher: 100, total_transactions: 4 };

  it("a média divide total e contagem do mesmo conjunto de linhas (voucher incluso nos dois)", () => {
    // 3 linhas em dinheiro somando 300 + 1 voucher de 100: 400 / 4, não 300 / 4.
    expect(heroFigures(base, "")).toEqual({ amount: 300, count: 4, average: 100, averageIncludesVoucher: true });
  });

  it("sem voucher a média é o total pelas transações", () => {
    expect(heroFigures({ total_amount: 300, total_voucher: 0, total_transactions: 3 }, "pix")).toEqual({
      amount: 300, count: 3, average: 100, averageIncludesVoucher: false,
    });
  });

  it("filtrado por voucher mostra o total de voucher, que a API deixa fora do caixa", () => {
    expect(heroFigures({ total_amount: 0, total_voucher: 150, total_transactions: 2 }, "voucher")).toEqual({
      amount: 150, count: 2, average: 75, averageIncludesVoucher: false,
    });
  });

  it("sem transações não divide por zero", () => {
    expect(heroFigures({ total_amount: 0, total_voucher: 0, total_transactions: 0 }, "")).toEqual({
      amount: 0, count: 0, average: 0, averageIncludesVoucher: false,
    });
    expect(heroFigures(null, "")).toEqual({ amount: 0, count: 0, average: 0, averageIncludesVoucher: false });
  });

  it("arredonda a média em centavos", () => {
    expect(heroFigures({ total_amount: 100, total_voucher: 0, total_transactions: 3 }, "").average).toBe(33.33);
  });
});
