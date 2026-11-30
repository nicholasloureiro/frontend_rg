import { describe, it, expect } from "vitest";
import {
  voucherState,
  addMonthsIso,
  validateVoucherForm,
  buildVoucherPayload,
  normalizeVoucherList,
  VOUCHER_ORIGINS,
  originLabel,
  voucherListParams,
  onlyBalanceAllowed,
  VOUCHER_STATUS_FILTERS,
} from "../vouchers";

const TODAY = "2026-11-30";

describe("voucherState", () => {
  it("is cancelado whenever the stored status says so, even with balance", () => {
    expect(voucherState({ status: "CANCELADO", balance: "50.00" }, TODAY).key).toBe("cancelado");
  });

  it("is utilizado when the balance is gone", () => {
    expect(voucherState({ status: "ATIVO", balance: "0.00" }, TODAY).key).toBe("utilizado");
    expect(voucherState({ status: "UTILIZADO", balance: "0" }, TODAY).key).toBe("utilizado");
  });

  it("is expirado when expires_at is before today and balance remains", () => {
    const s = voucherState({ status: "ATIVO", balance: "40", expires_at: "2026-11-29" }, TODAY);
    expect(s).toEqual({ key: "expirado", label: "Expirado", tone: "alert" });
  });

  it("is still ativo on its expiry day", () => {
    expect(voucherState({ status: "ATIVO", balance: "40", expires_at: TODAY }, TODAY).key).toBe("ativo");
  });

  it("trusts a server-computed is_expired / EXPIRADO", () => {
    expect(voucherState({ status: "ATIVO", balance: "1", is_expired: true }, TODAY).key).toBe("expirado");
    expect(voucherState({ status: "EXPIRADO", balance: "1" }, TODAY).key).toBe("expirado");
  });

  it("is ativo without expiry info", () => {
    expect(voucherState({ status: "ATIVO", balance: "10" }, TODAY)).toEqual({
      key: "ativo",
      label: "Ativo",
      tone: "ok",
    });
  });
});

describe("addMonthsIso", () => {
  it("adds 12 months", () => {
    expect(addMonthsIso("2026-11-30", 12)).toBe("2027-11-30");
  });
  it("clamps to the last day of a shorter month", () => {
    expect(addMonthsIso("2028-02-29", 12)).toBe("2029-02-28");
    expect(addMonthsIso("2026-01-31", 1)).toBe("2026-02-28");
  });
  it("returns empty for an invalid date", () => {
    expect(addMonthsIso("nope", 12)).toBe("");
  });
});

describe("validateVoucherForm", () => {
  const ok = { client: { id: 3, name: "Ana" }, clientName: "", amount: "150", origin: "MANUAL", expiresAt: "2027-11-30" };

  it("accepts a complete form", () => {
    expect(validateVoucherForm(ok, TODAY)).toEqual({});
  });

  it("requires a client or a free name", () => {
    expect(validateVoucherForm({ ...ok, client: null }, TODAY).client).toMatch(/cliente/i);
    expect(validateVoucherForm({ ...ok, client: null, clientName: "  Maria  " }, TODAY)).toEqual({});
  });

  it("parses pt-BR money and rejects zero or negative", () => {
    expect(validateVoucherForm({ ...ok, amount: "1.234,56" }, TODAY)).toEqual({});
    expect(validateVoucherForm({ ...ok, amount: "0" }, TODAY).amount).toMatch(/maior que zero/);
    expect(validateVoucherForm({ ...ok, amount: "" }, TODAY).amount).toBeTruthy();
  });

  it("rejects an expiry in the past", () => {
    expect(validateVoucherForm({ ...ok, expiresAt: "2026-11-29" }, TODAY).expiresAt).toMatch(/hoje/);
  });

  it("rejects an unknown origin", () => {
    expect(validateVoucherForm({ ...ok, origin: "X" }, TODAY).origin).toBeTruthy();
  });
});

describe("buildVoucherPayload", () => {
  it("sends client_id when a client was picked, amount as a fixed-2 string", () => {
    expect(
      buildVoucherPayload({
        client: { id: 3, name: "Ana" },
        clientName: "ignored",
        amount: "150,5",
        origin: "CREDITO_LOJA",
        expiresAt: "2027-11-30",
        notes: "  troca  ",
      })
    ).toEqual({ client_id: 3, amount: "150.50", origin: "CREDITO_LOJA", expires_at: "2027-11-30", notes: "troca" });
  });

  it("sends client_name otherwise and omits empty notes", () => {
    expect(
      buildVoucherPayload({ client: null, clientName: " Maria ", amount: "R$ 80", origin: "MANUAL", expiresAt: "", notes: "" })
    ).toEqual({ client_name: "Maria", amount: "80.00", origin: "MANUAL" });
  });
});

describe("normalizeVoucherList", () => {
  it("reads the documented paginated shape", () => {
    const out = normalizeVoucherList({
      count: 2,
      page: 1,
      total_pages: 1,
      totals: { emitido: "200", utilizado: "50", saldo: "150" },
      results: [{ id: 1 }, { id: 2 }],
    });
    expect(out.rows).toHaveLength(2);
    expect(out.totals).toEqual({ emitido: 200, utilizado: 50, saldo: 150 });
    expect(out.totalPages).toBe(1);
  });

  it("leaves totals null when the API doesn't send them (never fake zeros)", () => {
    expect(normalizeVoucherList({ results: [] }).totals).toBe(null);
    expect(normalizeVoucherList([{ id: 1 }]).rows).toHaveLength(1);
    expect(normalizeVoucherList(undefined).rows).toEqual([]);
  });
});

describe("origins", () => {
  it("offers Manual and Crédito da loja (cláusula 7) for manual creation", () => {
    expect(VOUCHER_ORIGINS.map((o) => o.value)).toEqual(["MANUAL", "CREDITO_LOJA"]);
    expect(originLabel("CREDITO_LOJA")).toBe("Crédito da loja (cláusula 7)");
    expect(originLabel("CANCELAMENTO")).toBe("Cancelamento de OS");
    expect(originLabel(undefined)).toBe("—");
  });
});

describe("voucherState com dado faltando", () => {
  it("sem balance, confia no status em vez de inventar 'utilizado'", () => {
    expect(voucherState({ status: "ATIVO" }, TODAY).key).toBe("ativo");
    expect(voucherState({ status: "ATIVO", balance: null }, TODAY).key).toBe("ativo");
    expect(voucherState({ status: "UTILIZADO" }, TODAY).key).toBe("utilizado");
  });
});

describe("filtros da lista de vouchers", () => {
  it("não oferece 'Expirado' como filtro, porque o backend não guarda esse status", () => {
    expect(VOUCHER_STATUS_FILTERS.map((s) => s.value)).not.toContain("EXPIRADO");
  });

  it("'somente com saldo' vira status=ATIVO no servidor, sem filtrar a página localmente", () => {
    expect(voucherListParams({ search: "ana", status: "", onlyBalance: true, page: 2, pageSize: 20 })).toEqual({
      search: "ana",
      status: "ATIVO",
      page: 2,
      page_size: 20,
    });
  });

  it("sem a caixa marcada, manda o status escolhido", () => {
    expect(voucherListParams({ search: "", status: "CANCELADO", onlyBalance: false, page: 1, pageSize: 20 })).toEqual({
      search: "",
      status: "CANCELADO",
      page: 1,
      page_size: 20,
    });
  });

  it("caixa marcada não se mistura com Utilizado/Cancelado", () => {
    expect(onlyBalanceAllowed("")).toBe(true);
    expect(onlyBalanceAllowed("ATIVO")).toBe(true);
    expect(onlyBalanceAllowed("UTILIZADO")).toBe(false);
    expect(onlyBalanceAllowed("CANCELADO")).toBe(false);
    expect(voucherListParams({ search: "", status: "UTILIZADO", onlyBalance: true, page: 1, pageSize: 20 }).status).toBe(
      "UTILIZADO"
    );
  });
});
