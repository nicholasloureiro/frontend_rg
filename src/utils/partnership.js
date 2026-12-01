// Partnership orders may close at R$ 0,00. Only an admin may set it; the
// VOUCHER type was retired (migrated to PARCERIA) and is only displayed.
const TYPES = [
  { value: "PARCERIA", label: "Parceria" },
  { value: "LINK", label: "Link" },
];
const LEGACY = { value: "VOUCHER", label: "Voucher (legado)" };

const upper = (v) => String(v || "").trim().toUpperCase();

export function partnershipTypeOptions(current) {
  const options = TYPES.map((t) => ({ ...t, disabled: false }));
  if (upper(current) === LEGACY.value) options.push({ ...LEGACY, disabled: true });
  return options;
}

export function partnershipFromOrder(order) {
  const os = order?.ordem_servico || order || {};
  return { isPartnership: Boolean(os.is_partnership), partnershipType: upper(os.partnership_type) };
}

export function partnershipPayload(state, isAdmin) {
  if (!isAdmin) return {};
  if (!state?.isPartnership) return { is_partnership: false, partnership_type: "" };
  const type = upper(state.partnershipType);
  if (type === LEGACY.value) return { is_partnership: true };
  return { is_partnership: true, partnership_type: TYPES.some((t) => t.value === type) ? type : "PARCERIA" };
}
