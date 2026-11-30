import CartaoGrafico from "./CartaoGrafico";
import ListaBarras from "./ListaBarras";
import { linhasMotivos } from "./lib/linhas";
import { indiceDestaque } from "./lib/listas";
import { tituloMotivo } from "./lib/titulos";
import { linhasDeMotivo } from "./lib/linhasMotivo";
import { plural, numeroOuNulo } from "./lib/formatos";

export default function MotivosNaoFechamento({ motivos, kpis, estado }) {
  // Field added by the redesigned API; until then the card is left out.
  if (estado !== "carregando" && !Array.isArray(motivos)) return null;
  const rows = linhasMotivos(motivos);
  const n = numeroOuNulo(kpis?.atendimentos_nao_fechados) ?? rows.reduce((a, r) => a + r.valor, 0);
  return (
    <CartaoGrafico
      id="motivos-nao-fechamento"
      className="col-metade"
      titulo={tituloMotivo(rows)}
      subtitulo={rows.length ? `${plural(n, "atendimento não fechado", "atendimentos não fechados")} no período` : null}
      estado={estado}
      vazio={rows.length === 0 ? "Nenhum atendimento não fechado no período." : null}
    >
      <ListaBarras linhas={linhasDeMotivo(rows)} destaque={indiceDestaque(rows, "valor")} />
    </CartaoGrafico>
  );
}
