import { describe, it, expect } from "vitest";
import { phaseLabel, phaseClassName } from "../orderPhases";

describe("orderPhases", () => {
  it("labels every phase in shop vocabulary, CANCELADA and EM_PRODUCAO included", () => {
    expect(phaseLabel("EM_PRODUCAO")).toBe("Em produção");
    expect(phaseLabel("CANCELADA")).toBe("Cancelada");
    expect(phaseLabel("AGUARDANDO_DEVOLUCAO")).toBe("Aguardando devolução");
    expect(phaseLabel("aguardando retirada")).toBe("Aguardando retirada");
  });

  it("returns a neutral fallback instead of the raw enum when unknown or empty", () => {
    expect(phaseLabel(null)).toBe("Sem fase");
    expect(phaseLabel("NOVA_FASE")).toBe("Nova fase");
  });

  it("gives a stable CSS class per phase", () => {
    expect(phaseClassName("CANCELADA")).toBe("phase-chip phase-cancelada");
    expect(phaseClassName(undefined)).toBe("phase-chip phase-desconhecida");
  });
});
