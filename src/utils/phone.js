import ptBR from "react-phone-number-input/locale/pt-BR";

// The shop is in Brazil and staff paste numbers from WhatsApp with or without
// +55, (34), spaces or dashes. A number without a country code is Brazilian:
// with `international` on, typing "34 99999-0902" turned into Spain (+34) and
// the old loaders stripped two digits they took for "55", losing the DDD.
//
// Stored format (what the API has always kept): "55" + DDD + number, digits
// only. A foreign number picked from the flag keeps its "+" so that reloading
// it does not read it as Brazilian.

const BR = "55";
// DDD (2) + number (8 landline / 9 mobile).
const isNational = (d) => d.length === 10 || d.length === 11;

export function phoneToApi(value) {
  const raw = String(value ?? "").trim();
  let digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const hasPlus = raw.startsWith("+");
  if (hasPlus && !digits.startsWith(BR)) return `+${digits}`;
  // A leading 0 is the trunk/carrier prefix ("0 34 …"), never part of the DDD.
  if (!hasPlus) digits = digits.replace(/^0+/, "");

  if (digits.startsWith(BR)) {
    const rest = digits.slice(BR.length);
    // "+55" typed into a field that already supplied +55.
    if (rest.startsWith(BR) && isNational(rest.slice(BR.length))) return rest;
    if (isNational(rest) || hasPlus) return digits;
  }
  // DDD 55 (RS) without the country code also lands here: 11 digits is national.
  if (isNational(digits)) return `${BR}${digits}`;
  return digits;
}

// PhoneInput takes E.164 ("+5534999990000").
export function toPhoneInputValue(stored) {
  const api = phoneToApi(stored);
  if (!api) return "";
  if (api.startsWith("+")) return api;
  if (api.startsWith(BR)) return `+${api}`;
  return `+${BR}${api}`;
}

// Same field everywhere (Triagem, OS, Clientes, Funcionários, perfil): starts on
// Brazil and reads what is typed as a national number; another country is still
// one click away on the flag.
export const PHONE_INPUT_PROPS = Object.freeze({
  defaultCountry: "BR",
  labels: ptBR,
  placeholder: "(34) 99999-0000",
});
