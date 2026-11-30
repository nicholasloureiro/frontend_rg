import { describe, it, expect } from "vitest";
import {
  validateContractDraft,
  normalizeContract,
  normalizeContractList,
  moveItem,
  draftFromContract,
  draftChanged,
  buildContractPayload,
  serializeStoredDraft,
  parseStoredDraft,
} from "../contract";

const valid = {
  title: "CONTRATO DE LOCAÇÃO",
  clauses: [{ titulo: "CLÁUSULA 1a – DO OBJETO", texto: "Linha 1\nLinha 2" }],
  declarations: ["Declaro que li."],
};

describe("validateContractDraft", () => {
  it("accepts a complete draft", () => {
    expect(validateContractDraft(valid)).toEqual({ valid: true, errors: {} });
  });

  it("requires a title", () => {
    const r = validateContractDraft({ ...valid, title: "  " });
    expect(r.valid).toBe(false);
    expect(r.errors.title).toMatch(/título/i);
  });

  it("requires at least one clause", () => {
    const r = validateContractDraft({ ...valid, clauses: [] });
    expect(r.errors.form).toMatch(/cláusula/);
  });

  it("points at the exact clause and field that is empty", () => {
    const r = validateContractDraft({
      ...valid,
      clauses: [valid.clauses[0], { titulo: "", texto: " " }],
    });
    expect(r.valid).toBe(false);
    expect(r.errors.clauses[0]).toBeUndefined();
    expect(r.errors.clauses[1]).toEqual({ titulo: expect.any(String), texto: expect.any(String) });
  });

  it("rejects blank declarations but allows none", () => {
    expect(validateContractDraft({ ...valid, declarations: [] }).valid).toBe(true);
    const r = validateContractDraft({ ...valid, declarations: ["ok", "  "] });
    expect(r.errors.declarations[1]).toBeTruthy();
    expect(r.errors.declarations[0]).toBeUndefined();
  });

  it("survives a missing draft", () => {
    expect(validateContractDraft(undefined).valid).toBe(false);
  });
});

describe("normalizeContract", () => {
  it("keeps version metadata and clause text with line breaks", () => {
    const c = normalizeContract({ id: 7, version: 2, title: "T", clauses: [{ titulo: "A", texto: "x\ny" }], declarations: ["d"], date_created: "2026-11-01T10:00:00-03:00", created_by: { name: "Ana" } });
    expect(c).toMatchObject({ id: 7, version: 2, title: "T", declarations: ["d"], createdBy: "Ana" });
    expect(c.clauses[0].texto).toBe("x\ny");
  });

  it("returns null for anything without clauses", () => {
    expect(normalizeContract(null)).toBe(null);
    expect(normalizeContract({ title: "x" })).toBe(null);
  });

  it("drops malformed clause/declaration entries", () => {
    const c = normalizeContract({ title: "T", clauses: [null, { titulo: "A" }, "x"], declarations: [null, "d", 3] });
    expect(c.clauses).toEqual([{ titulo: "A", texto: "" }]);
    expect(c.declarations).toEqual(["d"]);
  });
});

describe("normalizeContractList", () => {
  it("reads arrays and {results}, newest version first", () => {
    const list = normalizeContractList({ results: [{ id: 1, version: 1, clauses: [] }, { id: 2, version: 3, clauses: [] }] });
    expect(list.map((c) => c.version)).toEqual([3, 1]);
    expect(normalizeContractList(undefined)).toEqual([]);
  });

  it("mantém versões listadas sem o texto (a tela busca o texto ao abrir)", () => {
    const list = normalizeContractList([{ id: 4, version: 4, date_created: "2026-11-01" }, null, { foo: 1 }]);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 4, version: 4, clauses: [], dateCreated: "2026-11-01" });
  });
});

describe("moveItem", () => {
  it("moves within bounds and is a no-op at the edges", () => {
    expect(moveItem(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });
});

describe("draft helpers", () => {
  it("draftFromContract copies, so editing never mutates the shown version", () => {
    const c = normalizeContract({ title: "T", clauses: [{ titulo: "A", texto: "x" }], declarations: ["d"] });
    const d = draftFromContract(c);
    d.clauses[0].texto = "changed";
    expect(c.clauses[0].texto).toBe("x");
  });

  it("draftChanged compares content, not identity", () => {
    const c = normalizeContract(valid);
    expect(draftChanged(draftFromContract(c), c)).toBe(false);
    expect(draftChanged({ ...draftFromContract(c), title: "Outro" }, c)).toBe(true);
  });

  it("buildContractPayload trims titles and declarations but keeps texto line breaks", () => {
    expect(
      buildContractPayload({ title: " T ", clauses: [{ titulo: " A ", texto: "  x\n\ny  " }], declarations: [" d "] })
    ).toEqual({ title: "T", clauses: [{ titulo: "A", texto: "x\n\ny" }], declarations: ["d"] });
  });
});

describe("rascunho guardado do contrato", () => {
  const current = { version: 3, title: "CONTRATO", clauses: [{ titulo: "C1", texto: "a\nb" }], declarations: ["D1"] };
  const edited = { title: "CONTRATO NOVO", clauses: [{ titulo: "C1", texto: "a\nb\nc" }], declarations: ["D1"] };

  it("volta o rascunho da mesma versão base, com quebras de linha", () => {
    const raw = serializeStoredDraft(edited, current);
    expect(parseStoredDraft(raw, current)).toEqual(edited);
  });

  it("descarta rascunho feito sobre outra versão", () => {
    const raw = serializeStoredDraft(edited, current);
    expect(parseStoredDraft(raw, { ...current, version: 4 })).toBeNull();
  });

  it("descarta rascunho igual à versão atual (nada a recuperar)", () => {
    const raw = serializeStoredDraft(draftFromContract(current), current);
    expect(parseStoredDraft(raw, current)).toBeNull();
  });

  it("ignora lixo, vazio ou formato errado sem quebrar", () => {
    expect(parseStoredDraft(null, current)).toBeNull();
    expect(parseStoredDraft("{", current)).toBeNull();
    expect(parseStoredDraft(JSON.stringify({ baseVersion: 3, draft: { title: 1 } }), current)).toBeNull();
    expect(parseStoredDraft(JSON.stringify({ baseVersion: 3, draft: { ...edited, clauses: [{ titulo: "x" }] } }), current)).toBeNull();
  });
});
