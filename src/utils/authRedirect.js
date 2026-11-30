import { apiErrorMessage } from "./apiError";

const DEFAULT_TARGET = "/dashboard";

// Only same-app paths: "//host" and "/\host" are protocol-relative URLs in
// browsers and would turn ?redirect= into an open redirect.
export function safeRedirect(raw) {
  if (typeof raw !== "string" || !raw.startsWith("/")) return DEFAULT_TARGET;
  if (raw.startsWith("//") || raw.startsWith("/\\")) return DEFAULT_TARGET;
  if (raw === "/login" || raw.startsWith("/login?") || raw.startsWith("/login/")) return DEFAULT_TARGET;
  return raw;
}

export function loginPathFor(location) {
  const pathname = location?.pathname || "/";
  if (pathname === "/login") return `/login${location?.search || ""}`;
  if (pathname === "/") return "/login";
  const target = `${pathname}${location?.search || ""}${location?.hash || ""}`;
  return `/login?redirect=${encodeURIComponent(target)}`;
}

const NETWORK_CODES = new Set(["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT"]);

// authService.login throws response.data on HTTP errors and the axios error
// itself when the request never got an answer.
export function loginErrorMessage(err) {
  const fallback = "Verifique suas credenciais e tente novamente.";
  if (!err || typeof err !== "object") return fallback;
  if (NETWORK_CODES.has(err.code) || err.message === "Network Error") {
    return "Não foi possível conectar ao servidor. Verifique a internet e tente de novo.";
  }
  // An axios error object here carries English internals in `message`.
  if (err.isAxiosError) return fallback;
  const detail = typeof err.detail === "string" ? err.detail : "";
  if (/no active account found/i.test(detail)) return "CPF ou senha incorretos.";
  if (Array.isArray(err.non_field_errors) && typeof err.non_field_errors[0] === "string") {
    return err.non_field_errors[0];
  }
  return apiErrorMessage({ response: { data: err } }, fallback) || fallback;
}
