export function ticksDeData(pontos = [], granularidade = "dia") {
  const datas = pontos.map((p) => p.data);
  if (datas.length <= 1) return datas;
  if (granularidade === "mes") {
    return datas.length <= 12 ? datas : datas.filter((_, i) => i % 2 === 0);
  }
  const ultimo = datas.length - 1;
  const idx = [];
  for (let i = 0; i < ultimo; i += 7) idx.push(i);
  // A weekly tick 1–2 days before the last one would overlap its label.
  if (idx.length > 1 && ultimo - idx[idx.length - 1] < 3) idx.pop();
  idx.push(ultimo);
  return idx.map((i) => datas[i]);
}

const PASSOS = [1, 2, 2.5, 5, 10];

// Three ticks (0, mid, top) on round numbers; the top covers the data.
export function ticksY(max, { inteiro = false } = {}) {
  if (!(max > 0)) return [0];
  const bruto = max / 2;
  const mag = 10 ** Math.floor(Math.log10(bruto));
  let passo = PASSOS.map((p) => p * mag).find((p) => p >= bruto) ?? 10 * mag;
  if (inteiro) {
    passo = Math.max(1, Math.ceil(passo));
    if (!Number.isInteger(passo)) passo = Math.ceil(passo);
  }
  return [0, passo, passo * 2];
}
