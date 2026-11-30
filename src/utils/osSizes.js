// Size lists for the OS form, kept out of the 4k-line page so they can be
// tested and reused (list filters, print). Values are strings because that is
// what the API stores and returns.

const opt = (value, label = String(value)) => ({ value: String(value), label });

const range = (from, to, step = 1) => {
  const out = [];
  for (let n = from; n <= to; n += step) out.push(n);
  return out;
};

const signed = (n) => opt(n, n > 0 ? `+${n}` : String(n));

const INFANTIS = [1, 2, 4, 6, 8, 10, 12, 14, 16];

// 34–38 were requested for slim adult cuts; children's sizes stay.
export const PALETO_NUMEROS = [...INFANTIS, 34, 36, 38, ...range(40, 100, 2)].map(
  (n) => opt(n)
);

export const CALCA_NUMEROS = [...INFANTIS, ...range(30, 80, 2)].map((n) => opt(n));

export const CAMISA_NUMEROS = [
  ...range(1, 20),
  "S", "M", "L", "XL", "XXL", "3XL", "P", "G", "XG", "XXG", "EXG",
].map((n) => opt(n));

export const MANGA_MEDIDAS = range(20, 80).map((n) => opt(n));

export const CALCA_CINTURA = [
  opt("ajustavel", "Ajustável"),
  ...range(10, 80).map((n) => opt(n)),
];

export const CALCA_PERNA = range(10, 120).map((n) => opt(n));

export const CALCA_AJUSTE_COS = [...range(-4, -1), ...range(1, 4)].map(signed);

export const CALCA_AJUSTE_COMPRIMENTO = [...range(-50, -1), ...range(1, 50)].map(
  signed
);

export const CINTO_COMPRIMENTO = range(70, 150).map((n) => opt(n));

export const SAPATO_NUMEROS = range(1, 50).map((n) => opt(n));

export const withPlaceholder = (options, label) => [{ value: "", label }, ...options];
