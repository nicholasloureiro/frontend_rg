import { describe, it, expect } from "vitest";
import { normalizeSearchTerm, shouldSearch, phaseLabel, tabForResult, groupByTab } from "../orderSearch";

describe("search term rules", () => {
  it("min 3 characters for text, 1 for numbers (OS number), '#' ignored", () => {
    expect(shouldSearch("si")).toBe(false);
    expect(shouldSearch("sil")).toBe(true);
    expect(shouldSearch("  ")).toBe(false);
    expect(shouldSearch("1")).toBe(true);
    expect(shouldSearch("#12")).toBe(true);
    expect(shouldSearch("900.000")).toBe(true);
    expect(normalizeSearchTerm("  #12 ")).toBe("12");
    expect(normalizeSearchTerm(" silva ")).toBe("silva");
  });
});

describe("phases", () => {
  it("pt-BR labels incl. Cancelada", () => {
    expect(phaseLabel("CANCELADA")).toBe("Cancelada");
    expect(phaseLabel("AGUARDANDO_RETIRADA")).toBe("Aguardando retirada");
    expect(phaseLabel("FINALIZADO")).toBe("Finalizada");
    expect(phaseLabel("XYZ")).toBe("Xyz");
  });

  it("a late return lives in the Atrasadas tab", () => {
    expect(tabForResult({ phase: "AGUARDANDO_DEVOLUCAO", is_late: true })).toBe("ATRASADO");
    expect(tabForResult({ phase: "AGUARDANDO_DEVOLUCAO", is_late: false })).toBe("AGUARDANDO_DEVOLUCAO");
    expect(tabForResult({ phase: "AGUARDANDO_RETIRADA", is_late: true })).toBe("AGUARDANDO_RETIRADA");
  });

  it("a devolução de ontem fica em Aguardando devolução (tolerância de 1 dia)", () => {
    // 2026-12-10 ao meio-dia em São Paulo
    const now = new Date("2026-12-10T15:00:00Z");
    const base = { phase: "AGUARDANDO_DEVOLUCAO" };
    expect(tabForResult({ ...base, is_late: true, devolucao_date: "2026-12-09" }, now)).toBe("AGUARDANDO_DEVOLUCAO");
    expect(tabForResult({ ...base, is_late: false, devolucao_date: "2026-12-08" }, now)).toBe("ATRASADO");
    // Without the date (the search payload today) the server's is_late decides.
    expect(tabForResult({ ...base, is_late: true }, now)).toBe("ATRASADO");
  });

  it("groups results by tab in tab order", () => {
    expect(
      groupByTab([
        { phase: "FINALIZADO" },
        { phase: "PENDENTE" },
        { phase: "FINALIZADO" },
      ])
    ).toEqual([
      { tab: "PENDENTE", label: "Pendente", count: 1 },
      { tab: "FINALIZADO", label: "Finalizada", count: 2 },
    ]);
  });
});
