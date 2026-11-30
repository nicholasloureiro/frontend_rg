import CartaoGrafico from "./CartaoGrafico";
import ListaBarras from "./ListaBarras";
import { linhasDeMotivo } from "./lib/linhasMotivo";
import { linhasMotivos } from "./lib/linhas";
import { indiceDestaque } from "./lib/listas";
import { tituloCancelamento } from "./lib/titulos";
import { plural, numeroOuNulo } from "./lib/formatos";

export default function MotivosCancelamento({ motivos, kpis, estado }) {
  if (estado !== "carregando" && !Array.isArray(motivos)) return null;
  const rows = linhasMotivos(motivos);
  const n = numeroOuNulo(kpis?.atendimentos_cancelados) ?? rows.reduce((a, r) => a + r.valor, 0);
  return (
    <CartaoGrafico
      id="motivos-cancelamento"
      className="col-metade"
      titulo={tituloCancelamento(rows)}
      subtitulo={rows.length ? `${plural(n, "venda cancelada", "vendas canceladas")} no período` : null}
      estado={estado}
      vazio={rows.length === 0 ? "Nenhuma venda cancelada no período." : null}
    >
      <ListaBarras linhas={linhasDeMotivo(rows)} destaque={indiceDestaque(rows, "valor")} />
    </CartaoGrafico>
  );
}
