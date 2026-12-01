import { describe, it, expect } from "vitest";
import {
  isCurrentPath,
  getNavLinks,
  isAdmin,
  personTypeOf,
  splitPhoneLinks,
  ADMIN_ONLY_PATHS,
  PHONE_FIXED_PATHS,
} from "../navLinks";

const paths = (links) => links.map((l) => l.to);

describe("getNavLinks", () => {
  it("hides every admin page from ATENDENTE", () => {
    const visible = paths(getNavLinks("ATENDENTE"));
    for (const p of ["/financeiro", "/planilha", "/vouchers", "/motivos", "/contrato"]) {
      expect(visible).not.toContain(p);
    }
  });

  it("shows everything to ADMINISTRADOR", () => {
    const visible = paths(getNavLinks("ADMINISTRADOR"));
    for (const p of ADMIN_ONLY_PATHS) expect(visible).toContain(p);
    expect(visible).toContain("/reclamacoes");
    expect(visible).toContain("/ordens");
  });

  it("gives 'Erros e reclamações' to every role, including unknown and missing ones", () => {
    for (const role of ["ATENDENTE", "ADMINISTRADOR", "RECEPÇÃO", null, undefined]) {
      const link = getNavLinks(role).find((l) => l.to === "/reclamacoes");
      expect(link?.label).toBe("Erros e reclamações");
    }
  });

  it("treats a missing role like a non-admin (never leaks admin links while loading)", () => {
    const visible = paths(getNavLinks(null));
    expect(visible).not.toContain("/financeiro");
    expect(visible).not.toContain("/vouchers");
  });

  it("keeps the operational pages first so the phone bar shows them", () => {
    expect(paths(getNavLinks("ATENDENTE")).slice(0, 3)).toEqual([
      "/dashboard",
      "/triagem",
      "/ordens",
    ]);
  });

  it("returns fresh objects so callers can't mutate the shared list", () => {
    const a = getNavLinks("ADMINISTRADOR");
    a[0].label = "x";
    expect(getNavLinks("ADMINISTRADOR")[0].label).not.toBe("x");
  });
});

describe("labels", () => {
  it("names the dashboard 'Painel' and gives Ordens a short phone label", () => {
    const links = getNavLinks("ATENDENTE");
    expect(links.find((l) => l.to === "/dashboard").label).toBe("Painel");
    const ordens = links.find((l) => l.to === "/ordens");
    expect(ordens.label).toBe("Ordens de serviço");
    expect(ordens.shortLabel).toBe("Ordens");
  });
});

describe("splitPhoneLinks", () => {
  it("keeps Painel, Triagem, Ordens and Clientes on the phone bar for every role", () => {
    for (const role of ["ATENDENTE", "ADMINISTRADOR"]) {
      const { fixed } = splitPhoneLinks(getNavLinks(role), "/dashboard");
      expect(paths(fixed)).toEqual(PHONE_FIXED_PATHS);
    }
  });

  it("puts every admin page behind 'Mais' on phones", () => {
    const { more } = splitPhoneLinks(getNavLinks("ADMINISTRADOR"), "/dashboard");
    for (const p of ADMIN_ONLY_PATHS) expect(paths(more)).toContain(p);
  });

  it("lights 'Mais' only when the current page lives inside it", () => {
    const links = getNavLinks("ADMINISTRADOR");
    expect(splitPhoneLinks(links, "/vouchers").isInMore).toBe(true);
    expect(splitPhoneLinks(links, "/eventos/12").isInMore).toBe(true);
    expect(splitPhoneLinks(links, "/ordens").isInMore).toBe(false);
    expect(splitPhoneLinks(links, "/triagem").isInMore).toBe(false);
  });
});

describe("isAdmin / personTypeOf", () => {
  it("reads the role from user.person.person_type.type", () => {
    const user = { person: { person_type: { type: "ADMINISTRADOR" } } };
    expect(personTypeOf(user)).toBe("ADMINISTRADOR");
    expect(isAdmin(personTypeOf(user))).toBe(true);
  });

  it("is false for other roles and for no user", () => {
    expect(personTypeOf(null)).toBe(null);
    expect(isAdmin("ATENDENTE")).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});

describe("isCurrentPath", () => {
  it("o contrato de uma OS fica em Ordens de serviço, não na página Contrato", () => {
    expect(isCurrentPath("/ordens/1207/contrato", "/ordens")).toBe(true);
    expect(isCurrentPath("/ordens/1207/contrato", "/contrato")).toBe(false);
    expect(isCurrentPath("/contrato", "/contrato")).toBe(true);
  });
});
