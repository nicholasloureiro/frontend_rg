// Pure helpers for handing the contract PDF to the client.

export function contractFileName(orderId) {
  const id = String(orderId ?? "").replace(/[^\w-]/g, "");
  return id ? `contrato-os-${id}.pdf` : "contrato-os.pdf";
}
