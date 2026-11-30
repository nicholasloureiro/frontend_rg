// One source for "who sees which page": the sidebar and the admin pages' own
// guard read the same list, so hiding a link and blocking the route can't drift.
export const ADMIN_ROLE = "ADMINISTRADOR";

export const ADMIN_ONLY_PATHS = [
  "/planilha",
  "/financeiro",
  "/vouchers",
  "/motivos",
  "/contrato",
];

const ALL_LINKS = [
  { to: "/dashboard", iconBoot: "graph-up", label: "Painel" },
  { to: "/triagem", iconBoot: "clipboard-check", label: "Triagem" },
  { to: "/ordens", iconBoot: "list-check", label: "Ordens de serviço" },
  { to: "/eventos", iconBoot: "calendar2-event", label: "Eventos" },
  { to: "/clientes", iconBoot: "people", label: "Clientes" },
  { to: "/funcionarios", iconBoot: "person-lines-fill", label: "Funcionários" },
  { to: "/produtos", iconBoot: "box", label: "Produtos" },
  { to: "/reclamacoes", iconBoot: "exclamation-triangle", label: "Erros e reclamações" },
  { to: "/planilha", iconBoot: "table", label: "Planilha" },
  { to: "/financeiro", iconBoot: "currency-dollar", label: "Financeiro" },
  { to: "/vouchers", iconBoot: "ticket-perforated", label: "Vouchers" },
  { to: "/motivos", iconBoot: "list-ul", label: "Motivos" },
  { to: "/contrato", iconBoot: "file-earmark-text", label: "Contrato" },
];

export const personTypeOf = (user) => user?.person?.person_type?.type ?? null;

export const isAdmin = (personType) => personType === ADMIN_ROLE;

export function getNavLinks(personType) {
  const admin = isAdmin(personType);
  return ALL_LINKS.filter((link) => admin || !ADMIN_ONLY_PATHS.includes(link.to)).map(
    (link) => ({ ...link })
  );
}
