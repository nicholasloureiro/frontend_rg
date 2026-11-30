import { describe, it, expect } from "vitest";
import { descreverSelecao, mesmaSelecao } from "../filtros";

const HOJE = "2026-11-30";
const base = { dataInicio: HOJE, dataFim: HOJE, atendente: null, tipoCliente: null, formaPagamento: null, canalOrigem: null };
const disponiveis = { atendentes: [{ id: 7, nome: "Maria Lima" }], canais_origem: ["INSTAGRAM"] };

describe("descreverSelecao", () => {
  it("período sem filtros", () => {
    expect(descreverSelecao(base, HOJE, disponiveis)).toBe("Hoje, sem filtros");
  });
  it("período com filtros usa os rótulos dos chips", () => {
    expect(descreverSelecao({ ...base, atendente: "7", canalOrigem: "INSTAGRAM" }, HOJE, disponiveis)).toBe(
      "Hoje, Atendente: Maria Lima, Canal de origem: Instagram",
    );
  });
  it("valor sem opção conhecida aparece cru", () => {
    expect(descreverSelecao({ ...base, atendente: "99" }, HOJE, {})).toBe("Hoje, Atendente: 99");
  });
});

describe("mesmaSelecao", () => {
  it("compara período e dimensões, tratando vazio como ausente", () => {
    expect(mesmaSelecao(base, { ...base })).toBe(true);
    expect(mesmaSelecao(base, { ...base, atendente: "" })).toBe(true);
    expect(mesmaSelecao(base, { ...base, dataInicio: "2026-11-01" })).toBe(false);
    expect(mesmaSelecao(base, { ...base, atendente: 7 })).toBe(false);
    expect(mesmaSelecao(base, null)).toBe(false);
  });
});
