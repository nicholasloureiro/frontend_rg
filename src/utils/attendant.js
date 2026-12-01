// The person ids of employees are what the API takes as employee_id, so the
// logged-in user's person id is a valid attendant when their role may serve.
const ATTENDANT_ROLES = ["ATENDENTE", "ADMINISTRADOR"];

export const canBeAttendant = (user) =>
  Boolean(user?.person?.id) && ATTENDANT_ROLES.includes(user?.person?.person_type?.type);

// An OS opened without an attendant used to be blocked in the list ("defina
// um atendente antes de editar"); now whoever opens it is the default.
export function preselectAttendant(currentEmployeeId, user) {
  if (currentEmployeeId) return { employeeId: currentEmployeeId, preselected: false };
  if (canBeAttendant(user)) return { employeeId: user.person.id, preselected: true };
  return { employeeId: null, preselected: false };
}
