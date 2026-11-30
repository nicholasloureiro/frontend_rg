import Esqueleto from "./Esqueleto";

/**
 * Card shell shared by every block: <section> named by its takeaway title,
 * skeleton with the final height on first load, dimmed while refreshing.
 */
export default function CartaoGrafico({
  id,
  titulo,
  subtitulo,
  className = "",
  estado = "pronto",
  vazio = null,
  alturaEsqueleto = 160,
  tituloClasse = "cartao__titulo",
  children,
}) {
  const tituloId = `${id}-titulo`;
  const carregando = estado === "carregando";
  const atualizando = estado === "atualizando";
  return (
    <section
      className={`cartao ${atualizando ? "cartao--atualizando" : ""} ${className}`}
      aria-labelledby={tituloId}
      aria-busy={carregando || atualizando ? "true" : undefined}
    >
      {carregando ? (
        <>
          <h3 id={tituloId} className="visually-hidden">
            Carregando
          </h3>
          <Esqueleto linha />
          <Esqueleto altura={alturaEsqueleto} />
        </>
      ) : (
        <>
          <h3 id={tituloId} className={tituloClasse}>
            {titulo}
          </h3>
          {subtitulo && <p className="cartao__subtitulo">{subtitulo}</p>}
          {vazio ? <p className="cartao__vazio">{vazio}</p> : children}
        </>
      )}
    </section>
  );
}
