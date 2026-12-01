import { capitalizeText } from "./capitalizeText";

// A CPF identifies a person. Typing one that already belongs to someone else
// used to re-point the OS to that person and overwrite their name with what
// was typed (an attendant could rename the administrator). The server now
// refuses with 409 unless the attendant explicitly picks "Usar este cliente";
// these helpers let the OS and Triagem screens ask before saving.

export const CPF_TAKEN_CODE = "cpf_ja_cadastrado";
const CPF_WARNING_CODES = new Set([CPF_TAKEN_CODE, "cpf_invalido"]);

// GET clients/validate-cpf/ → the other person who owns the CPF, or null when
// it is free, invalid, or already the client of this OS.
export function cpfOwnerConflict(validation, currentClientId = null) {
  const person = validation?.person;
  if (!validation?.valid || !validation.exists || !person || person.id == null) return null;
  if (currentClientId != null && String(person.id) === String(currentClientId)) return null;
  return { id: person.id, name: person.name || "" };
}

// The strict save / pre-triage / register answer 409 cpf_ja_cadastrado with
// the owner; anything else is not an ownership conflict.
export function conflictFromError(error) {
  const data = error?.response?.data;
  if (error?.response?.status !== 409 || data?.code !== CPF_TAKEN_CODE) return null;
  return {
    message: typeof data.error === "string" ? data.error : "",
    person: data.person ? { id: data.person.id, name: data.person.name || "" } : null,
  };
}

// The draft never fails on these rules: each one comes back as a warning that
// used to be ignored behind "Rascunho salvo!". The CPF ones belong next to the
// CPF field; the rest are shown in the save dialog.
export function splitDraftWarnings(response) {
  const list = Array.isArray(response?.warnings) ? response.warnings : [];
  const valid = list.filter((w) => w && typeof w.message === "string" && w.message.trim());
  const cpf = valid.find((w) => CPF_WARNING_CODES.has(w.code)) || null;
  return { cpf, others: valid.filter((w) => w !== cpf) };
}

const CONTACT_KEYS = ["telefone", "email"];
const ADDRESS_KEYS = ["cep", "rua", "numero", "bairro", "cidade", "complemento"];

// "Usar este cliente": the form must show the record the OS will be linked to.
// The server keeps that person's name and only adds a typed phone, e-mail or
// address when they have none of that kind, so the owner's value wins where it
// exists and the typed one stays only where it would really be saved. The
// address goes as a whole: mixing the owner's street with a typed number would
// print an address nobody has.
export function fillFromOwner(current, owner, { nameKey = "nome" } = {}) {
  const next = { ...current, [nameKey]: owner?.nome || "" };
  for (const key of CONTACT_KEYS) {
    if (owner?.[key]) next[key] = owner[key];
  }
  if (ADDRESS_KEYS.some((key) => owner?.[key])) {
    for (const key of ADDRESS_KEYS) next[key] = owner[key] || "";
  }
  return next;
}

export function ownerNoticeText(person) {
  const name = capitalizeText(person?.name || "").trim();
  return `Este CPF já está cadastrado para ${name || "outra pessoa"}.`;
}
