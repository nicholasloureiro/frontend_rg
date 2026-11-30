import { useState } from "react";
import CartaoGrafico from "./CartaoGrafico";
import { mesclarAtendentes } from "./lib/dados";
import { abreviarNomes, nomeCompleto } from "./lib/nomes";
import { tituloAtendentes } from "./lib/titulos";
import { formatBRL, formatInt, formatPct, numeroOuNulo, plural } from "./lib/formatos";

const POUCOS = 5;
const MAX = 10;

export default function TabelaAtendentes({ vendido, conversao, kpis, filtros, alterar, estado }) {
  const [todos, setTodos] = useState(false);
  const semDados = !Array.isArray(vendido) && !Array.isArray(conversao);
  if (estado !== "carregando" && semDados) return null;

  const base = mesclarAtendentes(vendido, conversao);
  const rotulos = abreviarNomes(base.map((a) => a.nome));
  const linhas = base.map((a, i) => ({ ...a, rotulo: rotulos[i], valor: a.total_vendido }));
  const filtrado = Boolean(filtros.atendente);
  const titulo = tituloAtendentes(linhas, { filtrado });
  const lider = linhas.length === 1 || (linhas.length > 1 && linhas[0].total_vendido > linhas[1].total_vendido);
  const destaque = lider && linhas[0]?.total_vendido > 0 ? 0 : -1;
  const max = Math.max(0, ...linhas.map((l) => l.total_vendido));
  const loja = numeroOuNulo(kpis?.taxa_conversao);
  const visiveis = todos ? linhas : linhas.slice(0, MAX);

  return (
    <CartaoGrafico
      id="atendentes"
      className="col-atendentes"
      titulo={titulo}
      estado={estado}
      vazio={linhas.length === 0 ? "Nenhum atendimento no período." : null}
      alturaEsqueleto={180}
    >
      {loja !== null && <p className="atend__loja-movel">Conversão da loja: {formatPct(loja)}</p>}
      <div className="atend__cabecalho" aria-hidden="true">
        <span>Atendente</span>
        <span>Vendido</span>
        <span />
        <span className="atend__num">Atend.</span>
        <span className="atend__num">Fech.</span>
        <span>Conversão{loja !== null ? ` (loja: ${formatPct(loja)})` : ""}</span>
      </div>
      <ul className="atend__linhas">
        {visiveis.map((a, i) => {
          const pouco = a.num_atendimentos !== null && a.num_atendimentos < POUCOS;
          const completo = nomeCompleto(a.nome);
          const conv = a.taxa_conversao;
          const resumo = `${formatBRL(a.total_vendido)} vendidos, ${formatInt(a.num_atendimentos)} atendimentos, ${formatInt(a.num_fechados)} fechados, conversão ${formatPct(conv)}`;
          return (
            <li key={a.id ?? a.nome}>
              <button
                type="button"
                className="atend__linha"
                title={`${completo}: ${resumo}`}
                aria-label={`Filtrar por ${completo}. ${resumo}`}
                disabled={a.id === null || a.id === undefined}
                onClick={() => alterar({ atendente: String(a.id) })}
              >
                <span className="atend__nome">{a.rotulo}</span>
                <span className="barras__trilho" aria-hidden="true">
                  <span
                    className={`barras__barra ${i === destaque ? "barras__barra--destaque" : ""} ${a.total_vendido > 0 ? "" : "barras__barra--zero"}`}
                    style={{ width: max > 0 ? `${(a.total_vendido / max) * 100}%` : "0%" }}
                  />
                </span>
                <span className="atend__valor">{formatBRL(a.total_vendido)}</span>
                <span className="atend__num">{formatInt(a.num_atendimentos)}</span>
                <span className="atend__num">{formatInt(a.num_fechados)}</span>
                <span
                  className={`atend__conv ${pouco ? "atend__conv--pouco" : ""}`}
                  title={pouco ? `Poucos atendimentos no período (${a.num_atendimentos})` : undefined}
                >
                  <span className="atend__conv-trilho" aria-hidden="true">
                    {conv !== null && <span className="atend__conv-barra" style={{ width: `${Math.min(100, conv)}%` }} />}
                    {loja !== null && <span className="atend__conv-marca" style={{ left: `${Math.min(100, loja)}%` }} />}
                  </span>
                  <span className="atend__conv-valor atend__num">{formatPct(conv)}</span>
                </span>
                <span className="atend__meta">
                  {formatInt(a.num_atendimentos)} atend. · {a.num_fechados === null ? "— fechados" : plural(a.num_fechados, "fechado", "fechados")} · {formatPct(conv)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {linhas.length > MAX && (
        <button type="button" className="dash-link" onClick={() => setTodos((v) => !v)}>
          {todos ? "Mostrar menos" : `Ver todos os ${formatInt(linhas.length)}`}
        </button>
      )}
    </CartaoGrafico>
  );
}
