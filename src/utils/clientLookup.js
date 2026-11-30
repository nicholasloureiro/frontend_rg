// GET /clients/search/?cpf= returns one flat object
// ({ name, phone, email, address: { street, ... } }). The OS form expected an
// array with contacts/addresses, so the lookup never filled anything.

// The API stores phones with the 55 prefix; PhoneInput needs E.164.
export function toPhoneInputValue(phone) {
  if (!phone) return "";
  const raw = String(phone);
  if (raw.startsWith("+")) return raw;
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("55") && digits.length >= 12) return `+${digits}`;
  return `+55${digits}`;
}

export function mapClientLookup(cliente) {
  if (!cliente || Array.isArray(cliente)) return null;
  const address = cliente.address || {};
  return {
    nome: cliente.name || "",
    telefone: toPhoneInputValue(cliente.phone),
    email: cliente.email || "",
    cep: address.cep || "",
    rua: address.street || "",
    numero: address.number || "",
    bairro: address.neighborhood || "",
    cidade: address.city || "",
    complemento: address.complemento || address.complement || "",
  };
}

// Never overwrite what the attendant already typed: a late response must not
// erase work done while the lookup was in flight.
export function fillEmptyFields(current, found) {
  const next = { ...current };
  const filled = [];
  for (const [key, value] of Object.entries(found || {})) {
    if (value && !current[key]) {
      next[key] = value;
      filled.push(key);
    }
  }
  return { next, filled };
}
