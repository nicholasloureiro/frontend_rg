const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);
const TRACO = "—";

const palavras = (s) =>
  String(s ?? "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .split(/\s+/)
    .filter(Boolean);

const capitalizar = (p) => p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1);

const sobrenomes = (ps) => ps.slice(1).filter((p) => !PARTICULAS.has(p));

export function nomeCompleto(s) {
  const ps = palavras(s);
  if (ps.length === 0) return TRACO;
  return ps.map((p, i) => (i > 0 && PARTICULAS.has(p) ? p : capitalizar(p))).join(" ");
}

// The shop asked for shorter names: "MARIA FERNANDA DE SOUZA LIMA" → "Maria L.".
export function abreviarNome(s) {
  const ps = palavras(s);
  if (ps.length === 0) return TRACO;
  const ultimos = sobrenomes(ps);
  const primeiro = capitalizar(ps[0]);
  if (ultimos.length === 0) return primeiro;
  return `${primeiro} ${ultimos[ultimos.length - 1].charAt(0).toLocaleUpperCase("pt-BR")}.`;
}

function primeiroEUltimo(s) {
  const ps = palavras(s);
  const ultimos = sobrenomes(ps);
  if (ps.length === 0) return TRACO;
  if (ultimos.length === 0) return capitalizar(ps[0]);
  return `${capitalizar(ps[0])} ${capitalizar(ultimos[ultimos.length - 1])}`;
}

const repetidos = (labels) => {
  const vistos = new Map();
  labels.forEach((l) => vistos.set(l, (vistos.get(l) || 0) + 1));
  return (l) => vistos.get(l) > 1;
};

// Two "Maria L." in the same list would be indistinguishable, so only the
// colliding ones get longer labels; everyone else keeps the short form.
export function abreviarNomes(lista) {
  const curtos = lista.map(abreviarNome);
  const colide1 = repetidos(curtos);
  const medios = lista.map((s, i) => (colide1(curtos[i]) ? primeiroEUltimo(s) : curtos[i]));
  const colide2 = repetidos(medios);
  return lista.map((s, i) => (colide1(curtos[i]) && colide2(medios[i]) ? nomeCompleto(s) : medios[i]));
}

// Backend constants without accents that the shop reads every day.
const ACENTOS = {
  indicacao: "Indicação",
  "nao informado": "Não informado",
  "sem motivo informado": "Sem motivo informado",
  preco: "Preço",
  desistencia: "Desistência",
};

export function rotuloCategoria(s) {
  const t = String(s ?? "").trim();
  if (!t) return "Não informado";
  const baixo = t.toLocaleLowerCase("pt-BR").replace(/_/g, " ");
  if (ACENTOS[baixo]) return ACENTOS[baixo];
  return capitalizar(baixo);
}

const FASES = {
  PENDENTE: "Pendente",
  EM_PRODUCAO: "Em produção",
  RECUSADA: "Recusada",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  AGUARDANDO_DEVOLUCAO: "Aguardando devolução",
  FINALIZADO: "Finalizada",
  CANCELADA: "Cancelada",
};

export const rotuloFase = (fase) => FASES[fase] || "Outra";
