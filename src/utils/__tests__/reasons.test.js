import { describe, it, expect } from "vitest";
import { normalizeReasons, sortReasons, moveReason, validateReasonName, REASON_KINDS } from "../reasons";

const r = (id, name, sort_order, is_active = true) => ({ id, name, sort_order, is_active });

describe("normalizeReasons", () => {
  it("accepts a plain array, {results} and {reasons}", () => {
    expect(normalizeReasons([r(1, "A", 0)])).toHaveLength(1);
    expect(normalizeReasons({ results: [r(1, "A", 0)] })).toHaveLength(1);
    expect(normalizeReasons({ reasons: [r(1, "A", 0)] })).toHaveLength(1);
    expect(normalizeReasons(null)).toEqual([]);
  });
  it("defaults missing is_active to true and sort_order to the position", () => {
    expect(normalizeReasons([{ id: 1, name: "A" }, { id: 2, name: "B" }])).toEqual([
      { id: 1, name: "A", is_active: true, sort_order: 0 },
      { id: 2, name: "B", is_active: true, sort_order: 1 },
    ]);
  });
});

describe("sortReasons", () => {
  it("orders active first, then by sort_order, then name", () => {
    const out = sortReasons([r(1, "C", 2), r(2, "A", 1, false), r(3, "B", 1)]);
    expect(out.map((x) => x.id)).toEqual([3, 1, 2]);
  });
});

describe("moveReason", () => {
  const list = [r(1, "A", 0), r(2, "B", 1), r(3, "C", 2)];

  it("moves an item up and returns only the rows whose sort_order changed", () => {
    const { list: out, changed } = moveReason(list, 3, -1);
    expect(out.map((x) => x.id)).toEqual([1, 3, 2]);
    expect(changed).toEqual([
      { id: 3, sort_order: 1 },
      { id: 2, sort_order: 2 },
    ]);
  });

  it("renumbers gappy or duplicated sort_orders", () => {
    const { list: out, changed } = moveReason([r(1, "A", 5), r(2, "B", 5), r(3, "C", 9)], 1, 1);
    expect(out.map((x) => [x.id, x.sort_order])).toEqual([[2, 0], [1, 1], [3, 2]]);
    expect(changed.map((c) => c.id).sort()).toEqual([1, 2, 3]);
  });

  it("is a no-op at the edges and for unknown ids", () => {
    expect(moveReason(list, 1, -1).changed).toEqual([]);
    expect(moveReason(list, 3, 1).changed).toEqual([]);
    expect(moveReason(list, 99, 1).changed).toEqual([]);
  });
});

describe("validateReasonName", () => {
  const list = [r(1, "PREÇO", 0), r(2, "OUTROS", 1)];
  it("requires a name", () => {
    expect(validateReasonName("  ", list)).toMatch(/nome/i);
  });
  it("rejects duplicates ignoring case and accents, except itself", () => {
    expect(validateReasonName("preco", list)).toMatch(/já existe/);
    expect(validateReasonName("Preço", list, 1)).toBe(null);
    expect(validateReasonName("Data indisponível", list)).toBe(null);
  });
  it("caps the length", () => {
    expect(validateReasonName("x".repeat(101), list)).toMatch(/100/);
  });
});

it("names both kinds in shop words", () => {
  expect(REASON_KINDS.map((k) => [k.value, k.label])).toEqual([
    ["RECUSA", "Não fechou"],
    ["CANCELAMENTO", "Cancelamento pós-venda"],
    ["RECLAMACAO", "Erros e reclamações"],
  ]);
});
