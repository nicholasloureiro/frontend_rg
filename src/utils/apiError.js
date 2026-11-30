// The OS views answer validation failures as { error: "..." } with a pt-BR
// message; showing "Verifique sua conexão" instead left staff guessing.
export function apiErrorMessage(error, fallback = null) {
  const data = error?.response?.data;
  if (typeof data === "string") {
    const text = data.trim();
    // A Django 500 page is HTML, not a message for the attendant.
    return text && !text.startsWith("<") ? text : fallback;
  }
  if (data && typeof data === "object") {
    for (const key of ["error", "detail", "message"]) {
      if (typeof data[key] === "string" && data[key].trim()) return data[key];
    }
  }
  return fallback;
}

export const isCpfErrorMessage = (message) =>
  typeof message === "string" && /\bcpf\b/i.test(message);
