import { toNumber } from "./money";

// Text shown in a money input: "150" → "150,00". Kept apart from the input
// component so the payment rows and the cancel dialog prefill the same way.
export function moneyField(value) {
  const n = toNumber(value);
  return Number.isFinite(n) ? n.toFixed(2).replace(".", ",") : "";
}
