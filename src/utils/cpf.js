import validarCPF from "./ValidarCPF";

const digitsOf = (value) => String(value ?? "").replace(/\D/g, "");

// A pasted or 12th typed digit used to be kept and the CPF became invalid
// silently; capping at 11 keeps the field consistent with the mask.
export const sanitizeCpfInput = (value) => digitsOf(value).slice(0, 11);

// Returns a pt-BR message the attendant can act on, or null when valid.
// Callers decide whether an empty CPF is acceptable (criança, Triagem).
export function cpfError(value) {
  const digits = digitsOf(value);
  if (digits.length === 0) return "CPF é obrigatório";
  if (digits.length < 11) {
    const faltam = 11 - digits.length;
    return `CPF incompleto: faltam ${faltam} ${faltam === 1 ? "dígito" : "dígitos"}`;
  }
  if (digits.length > 11) return "CPF deve ter 11 dígitos";
  if (!validarCPF(digits)) {
    return "CPF inválido: dígitos verificadores não conferem";
  }
  return null;
}
