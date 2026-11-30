import { parseLocalDate } from "../../../utils/dateTime";
import { formatDataCurta } from "./formatos";

const pad = (n) => String(n).padStart(2, "0");
const DIA_MS = 86_400_000;

// UTC arithmetic so daylight-saving changes never shift a calendar day.
const paraUtc = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const deUtc = (ms) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
export const somarDias = (iso, n) => deUtc(paraUtc(iso) + n * DIA_MS);

export const diasNoPeriodo = (inicio, fim) => Math.round((paraUtc(fim) - paraUtc(inicio)) / DIA_MS) + 1;

export const PRESETS = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "ontem", rotulo: "Ontem" },
  { id: "7dias", rotulo: "7 dias" },
  { id: "mes", rotulo: "Este mês" },
  { id: "mes_passado", rotulo: "Mês passado" },
];

export function resolverPeriodo(preset, hoje) {
  const [y, m] = hoje.split("-").map(Number);
  switch (preset) {
    case "ontem": {
      const d = somarDias(hoje, -1);
      return { dataInicio: d, dataFim: d };
    }
    case "7dias":
      return { dataInicio: somarDias(hoje, -6), dataFim: hoje };
    case "mes":
      return { dataInicio: `${y}-${pad(m)}-01`, dataFim: hoje };
    case "mes_passado": {
      const primeiro = `${y}-${pad(m)}-01`;
      const fim = somarDias(primeiro, -1);
      return { dataInicio: `${fim.slice(0, 7)}-01`, dataFim: fim };
    }
    default:
      return { dataInicio: hoje, dataFim: hoje };
  }
}

export function presetDoPeriodo({ dataInicio, dataFim }, hoje) {
  const achado = PRESETS.find((p) => {
    const r = resolverPeriodo(p.id, hoje);
    return r.dataInicio === dataInicio && r.dataFim === dataFim;
  });
  return achado ? achado.id : "custom";
}

export function rotuloPeriodo(filtros, hoje) {
  const preset = presetDoPeriodo(filtros, hoje);
  if (preset !== "custom") return PRESETS.find((p) => p.id === preset).rotulo;
  if (filtros.dataInicio === filtros.dataFim) return formatDataCurta(filtros.dataInicio);
  return `${formatDataCurta(filtros.dataInicio)} – ${formatDataCurta(filtros.dataFim)}`;
}

const dataValida = (v) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return parseLocalDate(v) ? v : null;
};

// URL keys are short and in Portuguese so a shared link stays readable.
const DIMENSOES = [
  ["atendente", "atendente"],
  ["tipoCliente", "tipo"],
  ["formaPagamento", "pagamento"],
  ["canalOrigem", "canal"],
];

export function queryParaFiltros(params, hoje) {
  let de = dataValida(params.get("de"));
  let ate = dataValida(params.get("ate"));
  if (!de && !ate) {
    de = hoje;
    ate = hoje;
  } else {
    de = de || ate;
    ate = ate || de;
  }
  if (de > ate) [de, ate] = [ate, de];
  const filtros = { dataInicio: de, dataFim: ate };
  for (const [chave, param] of DIMENSOES) filtros[chave] = params.get(param) || null;
  return filtros;
}

export function periodoParaQuery(filtros, hoje) {
  const q = {};
  if (!(filtros.dataInicio === hoje && filtros.dataFim === hoje)) {
    q.de = filtros.dataInicio;
    q.ate = filtros.dataFim;
  }
  for (const [chave, param] of DIMENSOES) {
    if (filtros[chave]) q[param] = String(filtros[chave]);
  }
  return q;
}
