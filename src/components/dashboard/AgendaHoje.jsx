import { useState } from "react";
import { Link } from "react-router-dom";
import CartaoGrafico from "./CartaoGrafico";
import { IconeAlerta } from "./icones";
import { resumoAtraso } from "./lib/titulos";
import { abreviarNome, nomeCompleto } from "./lib/nomes";
import { formatInt, numeroOuNulo, plural } from "./lib/formatos";
import { diasNoPeriodo } from "./lib/periodo";
import { abaDoAtraso, abaDoHoje, linkDaOs } from "./lib/destinos";
import { tabName } from "../../utils/orderPhase";

const TIPO = { retirada: "retirada", devolucao: "devolução", prova: "prova" };
const MAX_ATRASO = 5;

const n = (v) => numeroOuNulo(v) ?? 0;
// A partial response must not read as "nothing today": a block counts as
// known only when at least one of its counts actually arrived.
const conhecido = (obj, chaves) => chaves.some((k) => numeroOuNulo(obj?.[k]) !== null);
const CHAVES_ATRASO = ["retiradas", "devolucoes"];
const CHAVES_DIA = ["provas", "retiradas", "devolucoes"];

// Days counted from the due date (yesterday = 1), not from the end of the
// one-day grace: "há 3 dias" is how late the client is, not how late we noticed.
function diasDeAtraso(item, hoje) {
  const d = numeroOuNulo(item.dias_atraso);
  if (d !== null) return d;
  if (item.data_prevista && hoje) return diasNoPeriodo(item.data_prevista, hoje) - 1;
  return null;
}

// The link shows the OS in its tab, so the screen reader says so too.
const destino = (id, aba) => (aba ? `Mostrar a OS ${id} na aba ${tabName(aba)}` : `Abrir OS ${id}`);

function LinhaAtraso({ item, hoje }) {
  const dias = diasDeAtraso(item, hoje);
  const tipo = TIPO[item.tipo] || item.tipo || "";
  const quando = dias === null ? "" : `há ${plural(dias, "dia", "dias")}`;
  const nome = nomeCompleto(item.cliente);
  const aba = abaDoAtraso(item);
  return (
    <li>
      <Link
        to={linkDaOs(aba, item.id)}
        className="agenda__linha"
        aria-label={`${destino(item.id, aba)} de ${nome}, ${tipo} atrasada ${quando}`.trim()}
        title={nome}
      >
        <span className="agenda__linha-nome">{abreviarNome(item.cliente)}</span>
        <span className="agenda__linha-tipo">{tipo}</span>
        <span className="agenda__linha-dias">{quando}</span>
        <span className="agenda__seta" aria-hidden="true">
          ›
        </span>
      </Link>
    </li>
  );
}

function ItensHoje({ itens }) {
  const grupos = [
    ["prova", "Provas"],
    ["retirada", "Retiradas"],
    ["devolucao", "Devoluções"],
  ];
  return (
    <div id="agenda-itens-hoje">
      {grupos.map(([tipo, titulo]) => {
        const doTipo = itens.filter((i) => i.tipo === tipo);
        if (doTipo.length === 0) return null;
        return (
          <div key={tipo}>
            <p className="agenda__grupo-titulo">{titulo}</p>
            <ul className="agenda__linhas">
              {doTipo.map((i) => (
                <li key={`${tipo}-${i.id}`}>
                  <Link
                    to={linkDaOs(abaDoHoje(i), i.id)}
                    className="agenda__linha agenda__linha--hoje"
                    aria-label={`${destino(i.id, abaDoHoje(i))} de ${nomeCompleto(i.cliente)}, ${TIPO[tipo]} hoje${i.atendente ? `, atendente ${nomeCompleto(i.atendente)}` : ""}`}
                  >
                    <span className="agenda__linha-nome">{abreviarNome(i.cliente)}</span>
                    <span className="agenda__linha-tipo">{i.atendente ? abreviarNome(i.atendente) : ""}</span>
                    <span className="agenda__seta" aria-hidden="true">
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default function AgendaHoje({ status, estado, hoje }) {
  const [verTodosAtraso, setVerTodosAtraso] = useState(false);
  const [verHoje, setVerHoje] = useState(false);

  const atrasoConhecido = conhecido(status?.em_atraso, CHAVES_ATRASO);
  const hojeConhecido = conhecido(status?.hoje, CHAVES_DIA);
  if (estado !== "carregando" && (!status || (!atrasoConhecido && !hojeConhecido))) {
    return (
      <CartaoGrafico id="agenda" className="col-agenda" titulo="Agenda indisponível">
        <p className="cartao__vazio">A agenda não veio nesta resposta do servidor.</p>
      </CartaoGrafico>
    );
  }

  const atraso = status?.em_atraso || {};
  const totalAtraso = n(atraso.retiradas) + n(atraso.devolucoes);
  const itensAtraso = Array.isArray(status?.itens_em_atraso)
    ? [...status.itens_em_atraso].sort(
        (a, b) =>
          (diasDeAtraso(b, hoje) ?? 0) - (diasDeAtraso(a, hoje) ?? 0) ||
          String(a.cliente || "").localeCompare(String(b.cliente || ""), "pt-BR"),
      )
    : null;
  const visiveis = itensAtraso ? (verTodosAtraso ? itensAtraso : itensAtraso.slice(0, MAX_ATRASO)) : [];

  const h = status?.hoje || {};
  const numerosHoje = [
    ["provas", "provas", "prova"],
    ["retiradas", "retiradas", "retirada"],
    ["devolucoes", "devoluções", "devolução"],
  ];
  const totalHoje = numerosHoje.reduce((a, [k]) => a + n(h[k]), 0);
  const prox = conhecido(status?.proximos_10_dias, CHAVES_DIA) ? status.proximos_10_dias : null;
  const itensHoje = Array.isArray(status?.itens_hoje) ? status.itens_hoje : null;

  let titulo = totalAtraso > 0 ? `${formatInt(totalAtraso)} em atraso` : "Nada em atraso";
  if (!atrasoConhecido && estado !== "carregando") titulo = "Atrasos indisponíveis";

  return (
    <CartaoGrafico
      id="agenda"
      className="col-agenda"
      titulo={titulo}
      // With late items the big red headline below is the visible title; the
      // h3 stays for screen readers so the section keeps its name.
      tituloClasse={totalAtraso > 0 ? "visually-hidden" : "agenda__nada"}
      estado={estado}
      alturaEsqueleto={220}
    >
      {totalAtraso > 0 ? (
        <div className="agenda__atraso">
          <p className="agenda__atraso-titulo" aria-hidden="true">
            <IconeAlerta />
            {titulo}
          </p>
          <p className="agenda__atraso-resumo">
            {resumoAtraso({
              retiradas: n(atraso.retiradas),
              devolucoes: n(atraso.devolucoes),
            })}
          </p>
          {itensAtraso && itensAtraso.length > 0 && (
            <ul className="agenda__linhas">
              {visiveis.map((item) => (
                <LinhaAtraso key={`${item.tipo}-${item.id}`} item={item} hoje={hoje} />
              ))}
            </ul>
          )}
          {itensAtraso && itensAtraso.length > MAX_ATRASO && (
            <button type="button" className="dash-link" onClick={() => setVerTodosAtraso((v) => !v)}>
              {verTodosAtraso ? "Mostrar menos" : `Ver todos os ${formatInt(itensAtraso.length)}`}
            </button>
          )}
        </div>
      ) : null}

      <div className="agenda__hoje">
        <p className="agenda__rotulo">Hoje</p>
        {!hojeConhecido && estado !== "carregando" ? (
          <p className="agenda__proximos">Números de hoje indisponíveis.</p>
        ) : (
          <ul className="agenda__numeros">
            {numerosHoje.map(([k, varios, um]) => (
              <li key={k} className={`agenda__numero ${n(h[k]) === 0 ? "agenda__numero--zero" : ""}`}>
                <strong>{formatInt(n(h[k]))}</strong>
                <span>{n(h[k]) === 1 ? um : varios}</span>
              </li>
            ))}
          </ul>
        )}
        {hojeConhecido && totalHoje === 0 && (
          <p className="agenda__proximos">Nenhuma prova, retirada ou devolução marcada para hoje.</p>
        )}
        {prox && (
          <p className="agenda__proximos">
            Próximos 10 dias: {plural(n(prox.provas), "prova", "provas")} ·{" "}
            {plural(n(prox.retiradas), "retirada", "retiradas")} ·{" "}
            {plural(n(prox.devolucoes), "devolução", "devoluções")}
          </p>
        )}
        {itensHoje && itensHoje.length > 0 && (
          <>
            <button
              type="button"
              className="dash-link"
              aria-expanded={verHoje}
              aria-controls="agenda-itens-hoje"
              onClick={() => setVerHoje((v) => !v)}
            >
              {verHoje ? "Esconder os de hoje" : `Ver os ${formatInt(itensHoje.length)} de hoje`}
            </button>
            {verHoje && <ItensHoje itens={itensHoje} />}
          </>
        )}
      </div>
    </CartaoGrafico>
  );
}
