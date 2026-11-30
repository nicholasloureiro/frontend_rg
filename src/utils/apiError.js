// The OS views answer validation failures as { error: "..." } with a pt-BR
// message; showing "Verifique sua conexão" instead left staff guessing.
// The backend runs with LANGUAGE_CODE "en-us", so DRF/Django's built-in
// replies (permission, not found, auth, throttling) arrive in English; staff
// must read pt-BR. Messages the views write themselves pass through as-is.
const DRF_DEFAULTS = [
  [/^You do not have permission/i, "Você não tem permissão para esta ação."],
  [/^Not found\.?$|^No .+ matches the given query\.?$/i, "Registro não encontrado."],
  [
    /^Authentication credentials were not provided|^Given token not valid|^Token is invalid|^Invalid token|^Incorrect authentication credentials|^User not found|^User is inactive/i,
    "Sua sessão expirou. Entre novamente.",
  ],
  [/^Method ".*" not allowed/i, "Ação não permitida."],
  [/^Request was throttled/i, "Muitas tentativas. Aguarde um instante e tente de novo."],
  [/^Malformed request|^JSON parse error|^Unsupported media type/i, "Requisição inválida. Tente de novo."],
  [/^A server error occurred/i, null],
];

const translateDefault = (message, fallback) => {
  const hit = DRF_DEFAULTS.find(([pattern]) => pattern.test(message.trim()));
  if (!hit) return message;
  return hit[1] ?? fallback;
};

export function apiErrorMessage(error, fallback = null) {
  const data = error?.response?.data;
  if (typeof data === "string") {
    const text = data.trim();
    // A Django 500 page is HTML, not a message for the attendant.
    return text && !text.startsWith("<") ? translateDefault(text, fallback) : fallback;
  }
  if (data && typeof data === "object") {
    for (const key of ["error", "detail", "message"]) {
      if (typeof data[key] === "string" && data[key].trim()) {
        return translateDefault(data[key], fallback);
      }
    }
  }
  return fallback;
}

export const isCpfErrorMessage = (message) =>
  typeof message === "string" && /\bcpf\b/i.test(message);
