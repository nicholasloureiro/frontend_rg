import "./ContractText.css";

// Renders a contract template ({title, clauses, declarations}) exactly as
// stored: texto keeps its line breaks (clause items are separate paragraphs
// joined with "\n"), and every declaration gets its own signature line. The
// OS print reuses this, so no text is hard-coded here.
// Extra props land on the <article>, e.g. the OS print's data-pdf-blocks so
// each clause is kept whole across PDF pages.
const ContractText = ({ contract, className = "", ...rest }) => {
  if (!contract) return null;
  const clauses = Array.isArray(contract.clauses) ? contract.clauses : [];
  const declarations = Array.isArray(contract.declarations) ? contract.declarations : [];
  return (
    <article className={`contract-text ${className}`} {...rest}>
      {contract.title ? <h2 className="contract-text-title">{contract.title}</h2> : null}
      {clauses.map((c, i) => (
        <section key={i} className="contract-text-clause">
          {c.titulo ? <h3 className="contract-text-clause-title">{c.titulo}</h3> : null}
          <p className="contract-text-body">{c.texto}</p>
        </section>
      ))}
      {declarations.length > 0 && (
        <div className="contract-text-declarations">
          {declarations.map((d, i) => (
            <div key={i} className="contract-text-declaration">
              <p className="contract-text-body">{d}</p>
              <p className="contract-text-signature">
                Assinatura: <span className="contract-text-line" aria-hidden="true" />
              </p>
            </div>
          ))}
        </div>
      )}
    </article>
  );
};

export default ContractText;
