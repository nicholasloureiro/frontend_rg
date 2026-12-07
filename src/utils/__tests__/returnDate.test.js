import { describe, it, expect } from "vitest";
import { nextMondayAfter, suggestReturnDate } from "../returnDate";

describe("nextMondayAfter", () => {
  it("evento no sábado devolve na segunda, dois dias depois", () => {
    expect(nextMondayAfter("2026-12-12")).toBe("2026-12-14");
  });

  it("evento no domingo devolve no dia seguinte", () => {
    expect(nextMondayAfter("2026-12-13")).toBe("2026-12-14");
  });

  it("evento na segunda devolve na segunda seguinte (estritamente depois)", () => {
    expect(nextMondayAfter("2026-12-14")).toBe("2026-12-21");
  });

  it("evento no meio da semana vai para a próxima segunda", () => {
    expect(nextMondayAfter("2026-12-09")).toBe("2026-12-14"); // quarta
    expect(nextMondayAfter("2026-12-11")).toBe("2026-12-14"); // sexta
    expect(nextMondayAfter("2026-12-15")).toBe("2026-12-21"); // terça
  });

  it("atravessa mês e ano", () => {
    expect(nextMondayAfter("2026-12-31")).toBe("2027-01-04");
    expect(nextMondayAfter("2027-02-27")).toBe("2027-03-01");
  });

  it("aceita data com hora e ignora a hora", () => {
    expect(nextMondayAfter("2026-12-12T23:30:00-03:00")).toBe("2026-12-14");
  });

  it("data vazia ou inválida não sugere nada", () => {
    expect(nextMondayAfter("")).toBe("");
    expect(nextMondayAfter(null)).toBe("");
    expect(nextMondayAfter("12/12/2026")).toBe("");
    expect(nextMondayAfter("2026-02-31")).toBe("");
  });
});

describe("suggestReturnDate", () => {
  const base = { eventDate: "2026-12-12", current: "", touched: false, isVenda: false };

  it("sugere a segunda depois do evento quando ninguém mexeu na devolução", () => {
    expect(suggestReturnDate(base)).toBe("2026-12-14");
  });

  it("recalcula quando o evento muda e a devolução ainda é a sugestão", () => {
    expect(suggestReturnDate({ ...base, eventDate: "2026-12-19", current: "2026-12-14" })).toBe("2026-12-21");
  });

  it("não sobrescreve devolução editada à mão (ou já salva na OS)", () => {
    expect(suggestReturnDate({ ...base, eventDate: "2026-12-19", current: "2026-12-16", touched: true })).toBeNull();
  });

  it("devolução vazia é preenchida mesmo depois de editada (ex.: voltou de Venda para Aluguel)", () => {
    expect(suggestReturnDate({ ...base, touched: true })).toBe("2026-12-14");
  });

  it("venda não tem devolução", () => {
    expect(suggestReturnDate({ ...base, isVenda: true })).toBeNull();
  });

  it("sem data de evento não sugere", () => {
    expect(suggestReturnDate({ ...base, eventDate: "" })).toBeNull();
  });

  it("não devolve nada quando a sugestão já é o valor atual", () => {
    expect(suggestReturnDate({ ...base, current: "2026-12-14" })).toBeNull();
  });
});
