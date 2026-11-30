import { parseLocalDate } from "../../../utils/dateTime";
import { numeroOuNulo } from "./formatos";
import { diasNoPeriodo } from "./periodo";

const UMA_CASA = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const SEMANA_PLURAL = ["domingos", "segundas", "terças", "quartas", "quintas", "sextas", "sábados"];
// Domingo and sábado are masculine nouns; the weekdays are feminine.
const MASCULINO = new Set([0, 6]);
const GLIFO = { acima: "▲", abaixo: "▼", igual: "=" };

// Direction is decided on the rounded value so "▲ 0,0%" never appears.
export function calcularDelta(atual, base, tipo = "rel") {
  const a = numeroOuNulo(atual);
  const b = numeroOuNulo(base);
  if (a === null || b === null) return null;
  let bruto;
  if (tipo === "pp") {
    bruto = a - b;
  } else {
    if (b === 0) return { semBase: true };
    bruto = ((a - b) / Math.abs(b)) * 100;
  }
  const valor = Math.round(Math.abs(bruto) * 10) / 10;
  const direcao = valor === 0 ? "igual" : bruto > 0 ? "acima" : "abaixo";
  const unidade = tipo === "pp" ? " p.p." : "%";
  return { direcao, valor, tipo, texto: `${GLIFO[direcao]} ${UMA_CASA.format(valor)}${unidade}` };
}

export function rotuloComparativo(comparativo, dataInicio, dataFim) {
  if (!comparativo || !comparativo.tipo) return null;
  if (comparativo.tipo === "media_mesmo_dia_semana") {
    const d = parseLocalDate(dataInicio);
    if (!d) return null;
    const n = comparativo.dias_base || 4;
    const dia = d.getDay();
    const ultimos = MASCULINO.has(dia) ? "dos últimos" : "das últimas";
    return `vs média ${ultimos} ${n} ${SEMANA_PLURAL[dia]}`;
  }
  if (comparativo.tipo === "periodo_anterior") {
    const n = comparativo.dias_base || diasNoPeriodo(dataInicio, dataFim);
    return `vs ${n} ${n === 1 ? "dia anterior" : "dias anteriores"}`;
  }
  return null;
}
