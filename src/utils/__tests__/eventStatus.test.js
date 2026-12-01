import { describe, it, expect } from "vitest";
import { eventStatusInfo } from "../eventStatus";

describe("eventStatusInfo", () => {
  it("maps every status the API returns to a label and a CSS class", () => {
    expect(eventStatusInfo("AGENDADO")).toEqual({ label: "Agendado", className: "event-status-agendado" });
    expect(eventStatusInfo("POSSUI PENDÊNCIAS")).toEqual({
      label: "Possui pendências",
      className: "event-status-pendencias",
    });
    expect(eventStatusInfo("FINALIZADO")).toEqual({ label: "Finalizado", className: "event-status-finalizado" });
  });

  it("keeps styling legacy values the backend no longer returns", () => {
    expect(eventStatusInfo("CANCELADO").className).toBe("event-status-cancelado");
    expect(eventStatusInfo("SEM DATA").label).toBe("Sem data");
  });

  it("tolerates case, missing accents and surrounding spaces", () => {
    expect(eventStatusInfo(" possui pendencias ").className).toBe("event-status-pendencias");
    expect(eventStatusInfo("agendado").label).toBe("Agendado");
  });

  it("falls back to a neutral badge without crashing", () => {
    expect(eventStatusInfo(null)).toEqual({ label: "Sem status", className: "event-status-desconhecido" });
    expect(eventStatusInfo("ALGO NOVO")).toEqual({ label: "ALGO NOVO", className: "event-status-desconhecido" });
  });
});
