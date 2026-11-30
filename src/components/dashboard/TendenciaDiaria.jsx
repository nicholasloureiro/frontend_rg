import { useState } from "react";
import { ResponsiveLine } from "@nivo/line";
import CartaoGrafico from "./CartaoGrafico";
import GrupoRadio from "./GrupoRadio";
import { useDashTokens } from "../../hooks/useDashTokens";
import { montarSerie } from "./lib/dados";
import { ticksDeData, ticksY } from "./lib/eixos";
import { tituloTendencia, formatMedida, MEDIDAS } from "./lib/titulos";
import { formatBRLCompacto, formatDataCurta, formatDataLonga, formatInt, formatMes } from "./lib/formatos";

const OPCOES = [
  { valor: "total_recebido", rotulo: "Recebido" },
  { valor: "total_vendido", rotulo: "Vendido" },
  { valor: "atendimentos_fechados", rotulo: "Fechados" },
];

// Only two points get a dot and a label: where the period ends and, on a
// range, its best day. Everything else on the line stays unlabelled.
function camadaMarcas({ serie, medida, tokens }) {
  return function Marcas({ xScale, yScale }) {
    const marcas = [];
    if (serie.maximo) marcas.push({ ...serie.maximo, cor: tokens["neutral-strong"] });
    if (serie.ultimo) marcas.push({ ...serie.ultimo, cor: tokens.accent });
    return (
      <g>
        {marcas.map((m) => {
          const x = xScale(m.x);
          const y = yScale(m.y);
          return (
            <g key={m.x}>
              <circle cx={x} cy={y} r={4} fill={m.cor} stroke={tokens.surface} strokeWidth={2} />
              <text x={x + 10} y={y} dominantBaseline="central" fontSize={13} fontWeight={600} fill={tokens.ink}>
                {formatMedida(medida, m.y)}
              </text>
            </g>
          );
        })}
      </g>
    );
  };
}

function descrever(pontos, medida, serie, granularidade, hoje) {
  if (!pontos.length) return "";
  const nome = MEDIDAS[medida].rotulo;
  const fmt = granularidade === "mes" ? formatMes : formatDataCurta;
  const maior = serie.contexto.reduce((m, p) => (p.y > m.y ? p : m), serie.contexto[0]);
  const partes = [
    `${nome} por ${granularidade === "mes" ? "mês" : "dia"} de ${fmt(pontos[0].data)} a ${fmt(pontos[pontos.length - 1].data)}.`,
    `Maior valor ${formatMedida(medida, maior.y)} em ${fmt(maior.x)}.`,
  ];
  if (serie.ultimo) {
    const quando = serie.ultimo.x === hoje ? "Hoje" : `Em ${fmt(serie.ultimo.x)}`;
    partes.push(`${quando} ${formatMedida(medida, serie.ultimo.y)}.`);
  }
  return partes.join(" ");
}

export default function TendenciaDiaria({ serieDiaria, estado, hoje }) {
  const [medida, setMedida] = useState("total_recebido");
  const [verTabela, setVerTabela] = useState(false);
  const [grafico, setGrafico] = useState(null);
  const tokens = useDashTokens(grafico);

  if (estado !== "carregando" && !Array.isArray(serieDiaria?.pontos)) return null;

  const pontos = serieDiaria?.pontos || [];
  const granularidade = serieDiaria?.granularidade === "mes" ? "mes" : "dia";
  const serie = montarSerie(pontos, medida);
  const dinheiro = MEDIDAS[medida].dinheiro;
  const yTicks = ticksY(Math.max(0, ...serie.contexto.map((p) => p.y)), { inteiro: !dinheiro });
  const fmtX = granularidade === "mes" ? formatMes : formatDataCurta;
  const titulo = tituloTendencia(pontos, medida, { hoje, granularidade });

  return (
    <CartaoGrafico id="tendencia" className="col-tendencia" titulo={titulo} estado={estado} alturaEsqueleto={240}>
      <div className="tendencia__controles">
        <GrupoRadio
          rotulo="Medida do gráfico"
          className="tendencia__medidas"
          opcoes={OPCOES}
          valor={medida}
          onChange={setMedida}
        />
        <button type="button" className="dash-link" aria-pressed={verTabela} onClick={() => setVerTabela((v) => !v)}>
          {verTabela ? "Ver gráfico" : "Ver tabela"}
        </button>
      </div>
      {verTabela ? (
        <div className="dash-tabela__rolagem">
          <table className="dash-tabela">
            <caption className="visually-hidden">{titulo}</caption>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col" className="num">Recebido</th>
                <th scope="col" className="num">Vendido</th>
                <th scope="col" className="num">Fechados</th>
              </tr>
            </thead>
            <tbody>
              {pontos.map((p) => (
                <tr key={p.data}>
                  <td>{granularidade === "mes" ? formatMes(p.data) : formatDataCurta(p.data)}</td>
                  <td className="num">{formatMedida("total_recebido", p.total_recebido)}</td>
                  <td className="num">{formatMedida("total_vendido", p.total_vendido)}</td>
                  <td className="num">{formatInt(p.atendimentos_fechados)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={setGrafico} className="tendencia__grafico" role="img" aria-label={descrever(pontos, medida, serie, granularidade, hoje)}>
          {tokens && (
            <ResponsiveLine
              data={[
                { id: "contexto", color: tokens["neutral-strong"], data: serie.contexto },
                { id: "periodo", color: tokens.accent, data: serie.periodo },
              ]}
              colors={(s) => s.color}
              margin={{ top: 16, right: 96, bottom: 28, left: 68 }}
              xScale={{ type: "point" }}
              yScale={{ type: "linear", min: 0, max: yTicks[yTicks.length - 1] || 1 }}
              curve="monotoneX"
              lineWidth={2}
              enablePoints={false}
              enableArea={false}
              enableGridX={false}
              enableGridY
              gridYValues={yTicks}
              axisTop={null}
              axisRight={null}
              axisBottom={{ tickSize: 0, tickPadding: 8, tickValues: ticksDeData(pontos, granularidade), format: fmtX }}
              axisLeft={{
                tickSize: 0,
                tickPadding: 8,
                tickValues: yTicks,
                format: (v) => (dinheiro ? formatBRLCompacto(v) : formatInt(v)),
              }}
              enableSlices="x"
              sliceTooltip={({ slice }) => {
                const p = slice.points[0];
                if (!p) return null;
                const quando = granularidade === "mes" ? formatMes(p.data.x) : formatDataLonga(p.data.x);
                return (
                  <div className="tendencia__dica">
                    {quando} — {formatMedida(medida, p.data.y)}
                  </div>
                );
              }}
              layers={["grid", "axes", "lines", "crosshair", camadaMarcas({ serie, medida, tokens }), "slices"]}
              theme={{
                text: { fill: tokens["ink-3"], fontSize: 12 },
                axis: {
                  domain: { line: { strokeWidth: 0 } },
                  ticks: { line: { strokeWidth: 0 }, text: { fill: tokens["ink-3"], fontSize: 12 } },
                },
                grid: { line: { stroke: tokens.grid, strokeWidth: 1 } },
                crosshair: { line: { stroke: tokens["ink-3"], strokeWidth: 1, strokeOpacity: 0.6 } },
              }}
              animate={false}
              isInteractive
            />
          )}
          {serie.todosZero && <p className="tendencia__vazio">Sem movimento neste período</p>}
        </div>
      )}
    </CartaoGrafico>
  );
}
