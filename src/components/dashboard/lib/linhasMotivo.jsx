import { formatInt, formatPct } from "./formatos";

export const linhasDeMotivo = (rows) =>
  rows.map((r) => {
    const texto = `${formatInt(r.valor)} · ${formatPct(r.percentual)}`;
    return {
      ...r,
      dica: `${r.rotulo}: ${texto}`,
      textoValor: (
        <>
          <strong>{formatInt(r.valor)}</strong> <span>· {formatPct(r.percentual)}</span>
        </>
      ),
    };
  });

