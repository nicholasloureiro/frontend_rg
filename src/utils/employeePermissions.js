import { isAdminUser } from "./contractView";

// The API refuses (403/400) what the Funcionários screen used to offer anyone:
// toggling accounts and changing roles is admin-only, nobody deactivates their
// own account, and the last active admin can be neither deactivated nor
// demoted. The screen offers only what the server will accept.

const ADMIN = "ADMINISTRADOR";
const personIdOf = (employee) => employee?.person_id ?? employee?.id;

const isLastActiveAdmin = (employee, employees) => {
  if (employee?.role !== ADMIN || !employee?.active) return false;
  const activeAdmins = (employees || []).filter((e) => e?.role === ADMIN && e?.active);
  return activeAdmins.every((e) => personIdOf(e) === personIdOf(employee));
};

export const canCreateEmployee = (user) => isAdminUser(user);

export function employeePermissions(employee, { user, employees } = {}) {
  const admin = isAdminUser(user);
  const self = user?.person?.id != null && personIdOf(employee) === user.person.id;
  const lastAdmin = isLastActiveAdmin(employee, employees);

  let toggleHint = "";
  if (!admin) toggleHint = "Só o administrador ativa ou desativa contas.";
  else if (self && employee?.active) toggleHint = "Você não pode desativar a sua própria conta.";
  else if (lastAdmin) toggleHint = "Este é o último administrador ativo: ative outro antes.";

  return {
    canEdit: admin || self,
    canToggle: admin && !toggleHint,
    canChangeRole: admin && !lastAdmin,
    toggleHint,
  };
}
