import { describe, it, expect } from "vitest";
import {
  complaintStatus,
  validateComplaint,
  buildComplaintPayload,
  normalizeComplaintList,
  monthStart,
  KIND_LABELS,
  categoryLabel,
  categoryOptions,
  categoryRows,
  CATEGORY_NONE,
} from "../complaints";
import { prepareBarList, shortName } from "../barList";

describe("complaintStatus", () => {
  it("is resolvido when a solução was written", () => {
    expect(complaintStatus({ solucao: "Trocamos a peça" })).toEqual({ key: "resolvido", label: "Resolvido", tone: "ok" });
  });
  it("is pendente when solução is empty or blank", () => {
    expect(complaintStatus({ solucao: "   " }).key).toBe("pendente");
    expect(complaintStatus({}).key).toBe("pendente");
  });
});

describe("validateComplaint", () => {
  const ok = { date: "2026-11-30", kind: "ERRO", employeeId: "4", relato: "Calça errada", solucao: "", orderId: "" };
  it("accepts the minimum", () => {
    expect(validateComplaint(ok, "2026-11-30")).toEqual({});
  });
  it("requires relato, tipo, vendedor and date", () => {
    const e = validateComplaint({ ...ok, relato: "  ", kind: "", employeeId: "", date: "" }, "2026-11-30");
    expect(Object.keys(e).sort()).toEqual(["date", "employeeId", "kind", "relato"]);
  });
  it("rejects a future date and a non-numeric OS", () => {
    expect(validateComplaint({ ...ok, date: "2026-12-01" }, "2026-11-30").date).toMatch(/futuro/);
    expect(validateComplaint({ ...ok, orderId: "#12a" }, "2026-11-30").orderId).toBeTruthy();
  });
  it("accepts an OS typed with #", () => {
    expect(validateComplaint({ ...ok, orderId: "#12" }, "2026-11-30")).toEqual({});
  });
});

describe("buildComplaintPayload", () => {
  it("trims text, sends ids as numbers and null for an empty OS", () => {
    expect(
      buildComplaintPayload({ date: "2026-11-30", kind: "RECLAMACAO", employeeId: "4", relato: " a ", solucao: " ", orderId: "" })
    ).toEqual({ date: "2026-11-30", kind: "RECLAMACAO", employee_id: 4, relato: "a", solucao: "", service_order_id: null });
  });
  it("category: sent when chosen, null only when a saved one is cleared, left out otherwise", () => {
    const base = { date: "2026-11-30", kind: "ERRO", employeeId: "4", relato: "x", solucao: "", orderId: "" };
    expect(buildComplaintPayload({ ...base, categoryId: "7" }).category_id).toBe(7);
    expect(buildComplaintPayload({ ...base, categoryId: "" }, 7).category_id).toBeNull();
    expect("category_id" in buildComplaintPayload({ ...base, categoryId: "" })).toBe(false);
  });
  it("strips # from the OS number", () => {
    expect(buildComplaintPayload({ date: "2026-11-30", kind: "ERRO", employeeId: "4", relato: "x", solucao: "", orderId: "#12" }).service_order_id).toBe(12);
  });
});

describe("normalizeComplaintList", () => {
  it("reads paginated and plain shapes", () => {
    expect(normalizeComplaintList({ results: [{ id: 1 }], count: 9, total_pages: 2, page: 1 })).toMatchObject({ count: 9, totalPages: 2 });
    expect(normalizeComplaintList([{ id: 1 }]).rows).toHaveLength(1);
    expect(normalizeComplaintList(null).rows).toEqual([]);
  });
});

it("monthStart gives the first day of the month", () => {
  expect(monthStart("2026-11-30")).toBe("2026-11-01");
});

it("labels kinds in shop words", () => {
  expect(KIND_LABELS).toEqual({ ERRO: "Erro", RECLAMACAO: "Reclamação" });
});

describe("shortName", () => {
  it("keeps first name + last surname initial, ignoring particles", () => {
    expect(shortName("MARIA FERNANDA DE SOUZA LIMA")).toBe("Maria L.");
    expect(shortName("joão")).toBe("João");
    expect(shortName("")).toBe("");
  });
});

describe("prepareBarList", () => {
  const rows = (pairs) => pairs.map(([label, value]) => ({ label, value }));

  it("sorts by value, widest bar = 100%, accents a unique leader", () => {
    const out = prepareBarList(rows([["A", 2], ["B", 8], ["C", 4]]));
    expect(out.map((r) => r.label)).toEqual(["B", "C", "A"]);
    expect(out[0]).toMatchObject({ pct: 100, accent: true });
    expect(out[1]).toMatchObject({ pct: 50, accent: false });
  });

  it("accents nobody on a tie at the top", () => {
    expect(prepareBarList(rows([["A", 3], ["B", 3]])).some((r) => r.accent)).toBe(false);
  });

  it("folds the tail beyond 6 rows into 'Outros (n itens)', last and never accented", () => {
    const out = prepareBarList(rows([["a", 9], ["b", 8], ["c", 7], ["d", 6], ["e", 5], ["f", 4], ["g", 3], ["h", 2]]));
    expect(out).toHaveLength(6);
    expect(out[5]).toMatchObject({ label: "Outros (3 itens)", value: 9, accent: false });
  });

  it("can keep the given order (months) and still accent the max", () => {
    const out = prepareBarList(rows([["set", 1], ["out", 5], ["nov", 2]]), { keepOrder: true });
    expect(out.map((r) => r.label)).toEqual(["set", "out", "nov"]);
    expect(out[1].accent).toBe(true);
  });

  it("drops zero/invalid values only when asked and handles empty input", () => {
    expect(prepareBarList([])).toEqual([]);
    expect(prepareBarList(rows([["a", 0]]))[0].pct).toBe(0);
  });
});

describe("categoria (motivos RECLAMACAO)", () => {
  const ok = { date: "2026-11-30", kind: "ERRO", employeeId: "4", relato: "Calça errada", solucao: "", orderId: "", categoryId: "" };

  it("é obrigatória ao registrar", () => {
    expect(validateComplaint(ok, "2026-11-30", { requireCategory: true }).categoryId).toBe("Escolha a categoria.");
    expect(validateComplaint({ ...ok, categoryId: "7" }, "2026-11-30", { requireCategory: true })).toEqual({});
  });

  it("é opcional ao editar um registro antigo", () => {
    expect(validateComplaint(ok, "2026-11-30", { requireCategory: false })).toEqual({});
    expect(validateComplaint(ok, "2026-11-30")).toEqual({});
  });

  it("vai como category_id numérico; vazia não é enviada (registro antigo continua sem)", () => {
    expect(buildComplaintPayload({ ...ok, categoryId: "7" }).category_id).toBe(7);
    expect("category_id" in buildComplaintPayload(ok)).toBe(false);
  });

  it("registro antigo mostra 'Sem categoria'", () => {
    expect(categoryLabel({ category: { id: 7, name: "Medida errada (curta)" } })).toBe("Medida errada (curta)");
    expect(categoryLabel({ category: null })).toBe("Sem categoria");
    expect(categoryLabel({})).toBe("Sem categoria");
  });

  it("o filtro 'Sem categoria' usa o valor que a API entende", () => {
    expect(CATEGORY_NONE).toBe("none");
  });
});

describe("categoryOptions", () => {
  const active = [{ id: 1, name: "Medida errada (curta)", is_active: true }, { id: 2, name: "Outros", is_active: true }];

  it("lista as categorias ativas", () => {
    expect(categoryOptions(active, null)).toEqual([{ value: "1", label: "Medida errada (curta)" }, { value: "2", label: "Outros" }]);
  });

  it("mantém a categoria já gravada mesmo se ela foi desativada", () => {
    expect(categoryOptions(active, { id: 9, name: "Cinto errado" })).toEqual([
      { value: "1", label: "Medida errada (curta)" },
      { value: "2", label: "Outros" },
      { value: "9", label: "Cinto errado (desativada)" },
    ]);
  });

  it("não duplica a categoria gravada que ainda está ativa", () => {
    expect(categoryOptions(active, { id: 2, name: "Outros" })).toHaveLength(2);
  });

  it("ignora motivos inativos que vierem na lista", () => {
    expect(categoryOptions([...active, { id: 3, name: "Velho", is_active: false }], null)).toHaveLength(2);
  });
});

describe("categoryRows", () => {
  it("transforma by_category em linhas do gráfico de barras, sem categoria incluso", () => {
    expect(
      categoryRows([
        { category_id: 4, name: "Roupa apertada ou larga", count: 5 },
        { category_id: null, name: "Sem categoria", count: 3 },
      ])
    ).toEqual([
      { key: "4", label: "Roupa apertada ou larga", title: "Roupa apertada ou larga", value: 5 },
      { key: "none", label: "Sem categoria", title: "Sem categoria", value: 3 },
    ]);
  });

  it("sem nome vira 'Sem categoria'", () => {
    expect(categoryRows([{ category_id: null, count: 1 }])[0].label).toBe("Sem categoria");
  });

  it("resumo sem by_category (servidor antigo) devolve null: 'Indisponível'", () => {
    expect(categoryRows(undefined)).toBeNull();
  });
});
