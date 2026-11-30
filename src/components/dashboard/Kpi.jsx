import Esqueleto from "./Esqueleto";

/** Shell for one KPI: label as h3, skeleton on first load, dimmed on refresh. */
export default function Kpi({ id, className = "", rotulo, dicaRotulo, estado, children }) {
  const carregando = estado === "carregando";
  const atualizando = estado === "atualizando";
  return (
    <section
      className={`kpi ${atualizando ? "kpi--atualizando" : ""} ${className}`}
      aria-labelledby={`${id}-rotulo`}
      aria-busy={carregando || atualizando ? "true" : undefined}
    >
      <h3 id={`${id}-rotulo`} className="kpi__rotulo" title={dicaRotulo}>
        {rotulo}
      </h3>
      {carregando ? <Esqueleto altura={56} /> : children}
    </section>
  );
}
