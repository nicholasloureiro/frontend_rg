import { useState } from "react";
import { Link } from "react-router-dom";
import CartaoGrafico from "./CartaoGrafico";
import GrupoRadio from "./GrupoRadio";
import { achatarOsDoDia, contarOsDoDia, FASES_OS } from "./lib/dados";
import { tituloOsDoDia } from "./lib/titulos";
import { abreviarNome, nomeCompleto, rotuloFase } from "./lib/nomes";
import { formatBRL, formatInt, numeroOuNulo } from "./lib/formatos";
import { abaDaOsDoDia, linkDaOs } from "./lib/destinos";

const CHIPS = {
  PENDENTE: "Pendentes",
  EM_PRODUCAO: "Em produção",
  RECUSADA: "Recusadas",
  AGUARDANDO_RETIRADA: "Aguardando retirada",
  AGUARDANDO_DEVOLUCAO: "Aguardando devolução",
  FINALIZADO: "Finalizadas",
  CANCELADA: "Canceladas",
  OUTRA: "Outras",
};
const MAX_LINHAS = 8;
const CHAVE_SESSAO = "painel.osDoDia.fase";

const lerFase = () => {
  try {
    return sessionStorage.getItem(CHAVE_SESSAO) || "TODAS";
  } catch {
    return "TODAS";
  }
};

export default function OsDoDia({ os, estado }) {
  const [fase, setFase] = useState(lerFase);
  const [aberta, setAberta] = useState(false);

  // An empty object is a partial response, not "no OS today".
  const veioAlgo = Boolean(os) && (FASES_OS.some(([campo]) => Array.isArray(os[campo])) || numeroOuNulo(os.total_do_dia) !== null);
  if (estado !== "carregando" && !veioAlgo) {
    return (
      <CartaoGrafico id="os-dia" className="col-os" titulo="OS de hoje indisponíveis">
        <p className="cartao__vazio">A lista de OS de hoje não veio nesta resposta do servidor.</p>
      </CartaoGrafico>
    );
  }

  const contagem = contarOsDoDia(os);
  const todas = achatarOsDoDia(os);
  const chips = [
    { valor: "TODAS", rotulo: "Todas", conta: formatInt(contagem.listadas) },
    ...FASES_OS.map(([, f]) => f)
      .filter((f) => contagem.porFase[f] > 0)
      .map((f) => ({ valor: f, rotulo: CHIPS[f], conta: formatInt(contagem.porFase[f]) })),
  ];
  // A remembered phase may have no rows today; fall back to "Todas".
  const faseValida = chips.some((c) => c.valor === fase) ? fase : "TODAS";
  const linhas = faseValida === "TODAS" ? todas : todas.filter((o) => o.fase === faseValida);
  const visiveis = aberta ? linhas : linhas.slice(0, MAX_LINHAS);
  const naoListadas = contagem.total - contagem.listadas;

  const escolher = (f) => {
    setFase(f);
    setAberta(false);
    try {
      sessionStorage.setItem(CHAVE_SESSAO, f);
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  };

  return (
    <CartaoGrafico
      id="os-dia"
      className="col-os"
      titulo={tituloOsDoDia(contagem)}
      estado={estado}
      alturaEsqueleto={260}
    >
      {todas.length > 0 && (
        <>
          <GrupoRadio rotulo="Filtrar OS de hoje por fase" opcoes={chips} valor={faseValida} onChange={escolher} />
          <div>
            <div className="os__cabecalho" aria-hidden="true">
              <span>Nº</span>
              <span>Cliente</span>
              <span>Atendente</span>
              <span className="os__cabecalho-valor">Valor</span>
              <span>Fase</span>
            </div>
            <ul className={`os__lista ${aberta ? "os__lista--aberta" : "os__lista--fechada"}`} aria-label="OS abertas hoje">
              {visiveis.map((o) => (
                <li key={o.id}>
                  <Link
                    // The card in its tab, where the phase's actions are.
                    to={linkDaOs(abaDaOsDoDia(o), o.id)}
                    className="os-linha"
                    aria-label={`${abaDaOsDoDia(o) ? "Mostrar" : "Abrir"} OS ${o.id}, ${nomeCompleto(o.cliente)}, ${rotuloFase(o.fase).toLowerCase()}, ${formatBRL(o.valor)}`}
                  >
                    <span className="os-linha__num">{o.id}</span>
                    <span className="os-linha__cliente" title={nomeCompleto(o.cliente)}>
                      {nomeCompleto(o.cliente)}
                    </span>
                    <span className="os-linha__atendente" title={nomeCompleto(o.atendente)}>
                      {o.atendente ? abreviarNome(o.atendente) : "—"}
                    </span>
                    <span className="os-linha__valor">{formatBRL(o.valor)}</span>
                    <span className="os-linha__fase">{rotuloFase(o.fase)}</span>
                    <span className="os-linha__meta">
                      nº {o.id} · {o.atendente ? abreviarNome(o.atendente) : "sem atendente"} · {rotuloFase(o.fase)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {(linhas.length > MAX_LINHAS || (!aberta && linhas.length > 5)) && (
            <button
              type="button"
              // 6–8 rows only overflow the 5-row phone list, so the button is
              // shown there only (CSS).
              className={`dash-link ${linhas.length > MAX_LINHAS || aberta ? "" : "os__mais--so-movel"}`}
              onClick={() => setAberta((v) => !v)}>
              {aberta ? "Mostrar menos" : `Ver todas as ${formatInt(linhas.length)}`}
            </button>
          )}
        </>
      )}
      {naoListadas > 0 && (
        <p className="cartao__rodape">
          {naoListadas === 1 ? "1 OS em outra fase não aparece" : `${formatInt(naoListadas)} OS em outras fases não aparecem`} nesta lista.
        </p>
      )}
    </CartaoGrafico>
  );
}
