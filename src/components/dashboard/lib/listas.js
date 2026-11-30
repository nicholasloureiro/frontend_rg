const sem = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

// "No answer" buckets say nothing about the shop, so they never lead a list.
export const FIXOS_NO_FIM = ["nao informado", "sem motivo informado", "outros"];

export const ehFixo = (rotulo) => FIXOS_NO_FIM.includes(sem(rotulo)) || sem(rotulo).startsWith("outros (");

export function ordenarComFixosNoFim(lista, chave, fixos = FIXOS_NO_FIM) {
  const pos = (row) => {
    const i = fixos.indexOf(sem(row.rotulo));
    return i === -1 ? -1 : i;
  };
  return lista
    .map((row, i) => ({ row, i }))
    .sort((a, b) => {
      const pa = pos(a.row);
      const pb = pos(b.row);
      if (pa !== pb) return pa - pb;
      const diff = (Number(b.row[chave]) || 0) - (Number(a.row[chave]) || 0);
      return diff !== 0 ? diff : a.i - b.i;
    })
    .map(({ row }) => row);
}

export function dobrarCauda(lista, max = 6) {
  if (lista.length <= max) return lista;
  const manter = lista.slice(0, max - 1);
  const cauda = lista.slice(max - 1);
  const soma = (k) => cauda.reduce((acc, r) => acc + (Number(r[k]) || 0), 0);
  const outros = {
    rotulo: `Outros (${cauda.length} itens)`,
    valor: soma("valor"),
    outros: true,
  };
  if (cauda.some((r) => r.percentual !== undefined && r.percentual !== null)) {
    outros.percentual = Math.round(soma("percentual") * 10) / 10;
  }
  if (cauda.some((r) => r.secundario !== undefined)) outros.secundario = soma("secundario");
  return [...manter, outros];
}

export function temEmpateNoTopo(lista, chave) {
  if (lista.length < 2) return false;
  return Number(lista[0][chave]) === Number(lista[1][chave]);
}

// One accent per card: only a clear, real leader gets it.
export function indiceDestaque(lista, chave) {
  if (lista.length === 0) return -1;
  if (temEmpateNoTopo(lista, chave)) return -1;
  const topo = lista[0];
  if (!(Number(topo[chave]) > 0) || ehFixo(topo.rotulo) || topo.outros) return -1;
  return 0;
}
