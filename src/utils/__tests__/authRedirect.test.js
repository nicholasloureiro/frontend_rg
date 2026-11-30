import { describe, it, expect } from "vitest";
import { safeRedirect, loginPathFor, loginErrorMessage } from "../authRedirect";

describe("safeRedirect", () => {
  it("keeps internal paths with query and hash", () => {
    expect(safeRedirect("/ordens/25?aba=pagamento#x")).toBe("/ordens/25?aba=pagamento#x");
  });

  it("falls back to the dashboard for missing, external or login targets", () => {
    expect(safeRedirect(null)).toBe("/dashboard");
    expect(safeRedirect("https://evil.example")).toBe("/dashboard");
    expect(safeRedirect("//evil.example/x")).toBe("/dashboard");
    expect(safeRedirect("/login?redirect=/x")).toBe("/dashboard");
    expect(safeRedirect("/\\evil")).toBe("/dashboard");
  });
});

describe("loginPathFor", () => {
  it("carries the current page so login can return to it", () => {
    expect(loginPathFor({ pathname: "/ordens/25", search: "?a=1", hash: "" })).toBe("/login?redirect=%2Fordens%2F25%3Fa%3D1");
  });

  it("does not loop on the login page or add noise for the root", () => {
    expect(loginPathFor({ pathname: "/login", search: "?redirect=%2Fx" })).toBe("/login?redirect=%2Fx");
    expect(loginPathFor({ pathname: "/", search: "" })).toBe("/login");
  });
});

describe("loginErrorMessage", () => {
  it("explains a network failure", () => {
    expect(loginErrorMessage({ code: "ERR_NETWORK", message: "Network Error" })).toBe("Não foi possível conectar ao servidor. Verifique a internet e tente de novo.");
    expect(loginErrorMessage({ code: "ECONNABORTED" })).toMatch(/^Não foi possível conectar/);
  });

  it("translates the simplejwt wrong-credentials message", () => {
    expect(loginErrorMessage({ detail: "No active account found with the given credentials" })).toBe("CPF ou senha incorretos.");
  });

  it("shows other server messages as sent", () => {
    expect(loginErrorMessage({ detail: "Usuário inativo. Fale com o administrador." })).toBe("Usuário inativo. Fale com o administrador.");
    expect(loginErrorMessage({ error: "Conta bloqueada" })).toBe("Conta bloqueada");
    expect(loginErrorMessage({ non_field_errors: ["CPF inválido"] })).toBe("CPF inválido");
  });

  it("falls back to a generic hint", () => {
    expect(loginErrorMessage({})).toBe("Verifique suas credenciais e tente novamente.");
    expect(loginErrorMessage(undefined)).toBe("Verifique suas credenciais e tente novamente.");
  });
});
