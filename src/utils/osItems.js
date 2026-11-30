// Accessory catalogue for the OS form. The keys double as the boolean field
// names in the form state and as `tipo` in the API payload, so the sold-items
// lists and the preview stay in step when an accessory is added (e.g. meia).
export const ACCESSORIES = [
  { key: "suspensorio", label: "Suspensório" },
  { key: "passante", label: "Passante" },
  { key: "lenco", label: "Lenço" },
  { key: "gravata", label: "Gravata" },
  { key: "cinto", label: "Cinto" },
  { key: "sapato", label: "Sapato" },
  { key: "meia", label: "Meia" },
  { key: "colete", label: "Colete" },
];

export const selectedAccessoryKeys = (formData) =>
  ACCESSORIES.filter((a) => formData?.[a.key]).map((a) => a.key);

// Preview lines used to print "Azul - " when the description was empty.
export const joinFilled = (parts, separator = " - ") =>
  parts
    .filter((p) => p !== null && p !== undefined && String(p).trim() !== "")
    .join(separator);
