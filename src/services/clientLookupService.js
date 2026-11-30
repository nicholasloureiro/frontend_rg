import api from "./api";

// Typeahead search for pickers (voucher, complaint). Kept apart from
// clientService so pickers can pass an AbortSignal: a slow answer for "ma"
// must never overwrite the newer one for "maria".
export const searchClients = async (search, { signal, pageSize = 8 } = {}) => {
  const response = await api.get("/api/v1/clients/list/", {
    params: { search, page: 1, page_size: pageSize },
    signal,
  });
  const data = response.data;
  const rows = Array.isArray(data?.clients) ? data.clients : Array.isArray(data) ? data : [];
  return rows.map((c) => ({ id: c.id, name: c.name, cpf: c.cpf || "" }));
};
