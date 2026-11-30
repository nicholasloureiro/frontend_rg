import CartaoGrafico from "./CartaoGrafico";
import ListaBarras from "./ListaBarras";
import { linhasTipoCliente } from "./lib/linhas";
import { indiceDestaque } from "./lib/listas";
import { tituloTipoCliente } from "./lib/titulos";
import { formatBRL, formatInt, numeroOuNulo } from "./lib/formatos";

export default function TipoCliente({ tipos, kpis, alterar, estado }) {
  if (estado !== "carregando" && !Array.isArray(tipos)) return null;
  const rows = linhasTipoCliente(tipos);
  const total = numeroOuNulo(kpis?.total_vendido) ?? rows.reduce((a, r) => a + r.valor, 0);
  const linhas = rows.map((r) => ({
    rotulo: r.rotulo,
    valor: r.valor,
    dica: `${r.rotulo}: ${formatBRL(r.valor)} vendidos em ${formatInt(r.secundario)} OS fechadas`,
    textoAcessivel: `${formatBRL(r.valor)} vendidos, ${formatInt(r.secundario)} OS fechadas`,
    textoValor: (
      <>
        <strong>{formatBRL(r.valor)}</strong> <span>· {formatInt(r.secundario)}</span>
      </>
    ),
    onClick: r.outros || !r.tipo ? undefined : () => alterar({ tipoCliente: r.tipo }),
  }));
  return (
    <CartaoGrafico
      id="tipo-cliente"
      className="col-metade"
      titulo={tituloTipoCliente(rows, total)}
      subtitulo={rows.length ? "Valor vendido · OS fechadas" : null}
      estado={estado}
      vazio={rows.length === 0 ? "Nenhuma venda no período." : null}
    >
      <ListaBarras linhas={linhas} destaque={indiceDestaque(rows, "valor")} rotuloAcao="Filtrar por tipo de cliente" />
    </CartaoGrafico>
  );
}
