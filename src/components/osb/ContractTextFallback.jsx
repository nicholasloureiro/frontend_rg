// Same props as src/components/contract/ContractText.jsx (built on another
// branch) so the wiring stage only swaps the re-export in contractText.js.
// Clause text comes from the backend; line breaks inside `texto` are kept.
export default function ContractTextFallback({ title, clauses = [], declarations = [] }) {
  return (
    <section className="osb-contract-text" aria-label="Texto do contrato">
      {title && <h3 className="osb-contract-text__title">{title}</h3>}
      {clauses.map((c, index) => (
        <div key={index} className="osb-contract-text__clause">
          <p className="osb-contract-text__heading">{c.titulo}</p>
          <p className="osb-contract-text__body">{c.texto}</p>
        </div>
      ))}
      {declarations.map((d, index) => (
        <div key={`d-${index}`} className="osb-contract-text__declaration">
          <p>{d}</p>
          <p className="osb-contract-text__signature">Assinatura: ________________________________</p>
        </div>
      ))}
    </section>
  );
}
