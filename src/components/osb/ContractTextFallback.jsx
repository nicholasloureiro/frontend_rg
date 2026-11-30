// Same API as src/components/contract/ContractText.jsx ({contract, className},
// contract = {title, clauses, declarations}) so the wiring stage only swaps the
// re-export in contractText.js. Clause text comes from the backend; line
// breaks inside `texto` are kept.
export default function ContractTextFallback({ contract, className = "" }) {
  if (!contract) return null;
  const clauses = Array.isArray(contract.clauses) ? contract.clauses : [];
  const declarations = Array.isArray(contract.declarations) ? contract.declarations : [];
  return (
    <section className={`osb-contract-text ${className}`.trim()} aria-label="Texto do contrato">
      {contract.title && <h3 className="osb-contract-text__title">{contract.title}</h3>}
      {clauses.map((c, index) => (
        <div key={index} className="osb-contract-text__clause">
          {c.titulo && <p className="osb-contract-text__heading">{c.titulo}</p>}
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
