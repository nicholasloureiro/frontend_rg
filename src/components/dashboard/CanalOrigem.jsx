import CartaoGrafico from "./CartaoGrafico";
import ListaBarras from "./ListaBarras";
import { linhasCanal } from "./lib/linhas";
import { indiceDestaque } from "./lib/listas";
import { tituloCanal } from "./lib/titulos";
import { formatInt, formatPct, numeroOuNulo } from "./lib/formatos";

export default function CanalOrigem({ canais, kpis, alterar, estado }) {
  if (estado !== "carregando" && !Array.isArray(canais)) return null;
  const rows = linhasCanal(canais);
  const total = numeroOuNulo(kpis?.total_atendimentos) ?? rows.reduce((a, r) => a + r.valor, 0);
  const destaque = indiceDestaque(rows, "valor");
  const linhas = rows.map((r) => {
    const texto = `${formatInt(r.secundario)} de ${formatInt(r.valor)} · ${formatPct(r.conversao)}`;
    return {
      rotulo: r.rotulo,
      // Light track = atendimentos, darker bar = fechados: same unit, one baseline.
      fundo: r.valor,
      valor: r.secundario,
      dica: `${r.rotulo}: ${formatInt(r.secundario)} fechados de ${formatInt(r.valor)} atendimentos (${formatPct(r.conversao)})`,
      textoAcessivel: `${formatInt(r.secundario)} fechados de ${formatInt(r.valor)} atendimentos, ${formatPct(r.conversao)}`,
      textoValor: (
        <>
          <strong>{formatInt(r.secundario)}</strong> <span>de {formatInt(r.valor)} · {formatPct(r.conversao)}</span>
        </>
      ),
      onClick: r.outros || !r.canal ? undefined : () => alterar({ canalOrigem: r.canal }),
      texto,
    };
  });
  return (
    <CartaoGrafico
      id="canal-origem"
      className="col-metade"
      titulo={tituloCanal(rows, total)}
      subtitulo={rows.length ? "Faixa de fundo: atendimentos · barra: fechados" : null}
      estado={estado}
      vazio={rows.length === 0 ? "Nenhum atendimento no período." : null}
    >
      <ListaBarras linhas={linhas} destaque={destaque} rotuloAcao="Filtrar por canal" />
    </CartaoGrafico>
  );
}
