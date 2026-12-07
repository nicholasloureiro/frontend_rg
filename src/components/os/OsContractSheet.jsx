import React from "react";
import PropTypes from "prop-types";
import logo from "../../assets/logo.png";
import ContractText from "../contract/ContractText";
import { capitalizeText } from "../../utils/capitalizeText";
import { formatCurrency } from "../../utils/format";
import { formatDateBR } from "../../utils/dateTime";
import { toNumber } from "../../utils/money";
import { sheetFacts, sheetItemRows } from "../../utils/contractSheet";
import "./OsContractSheet.css";

// One copy of the contract sized for one A4 portrait sheet: the PDF
// (utils/contractPdf) and the contract page's print both render it, twice per
// order (via do cliente, via da loja). Every size is in em of --sheet-font,
// which the fit step lowers (9 → 7.5pt) until the copy fits the sheet.
// The clause text comes from the backend through ContractText, the same
// renderer as the contract page, so the wording cannot drift.

const OsContractSheet = ({ orderId, form, items, payments, brandName, refusal, contract, via, fontPt }) => {
  const f = form || {};
  const rows = sheetItemRows(items, { modalidade: f.tipoPagamento, brandName: brandName || (() => "") });
  const clauses = contract ? { ...contract, title: "", declarations: [] } : null;
  const declarations = contract ? { title: "", clauses: [], declarations: contract.declarations } : null;
  const style = fontPt ? { "--sheet-font": `${fontPt}pt` } : undefined;

  return (
    <article className="os-sheet" data-os-sheet="" style={style}>
      {via ? <p className="os-sheet__via">{via}</p> : null}

      <header className="os-sheet__head">
        <img className="os-sheet__logo" src={logo} alt="Roupa de Gala" />
        <div>
          <h1 className="os-sheet__title">{contract?.title || "CONTRATO DE LOCAÇÃO"}</h1>
          <p className="os-sheet__brand">Roupa de Gala</p>
        </div>
        <dl className="os-sheet__os">
          <dt>OS nº</dt>
          <dd className="os-sheet__os-number">{orderId || "—"}</dd>
          <dt>Data</dt>
          <dd>{formatDateBR(f.dataPedido)}</dd>
        </dl>
      </header>

      {refusal && (refusal.reason || refusal.justification) && (
        <p className="os-sheet__refusal">
          <strong>OS RECUSADA</strong>
          {refusal.reason ? ` · Motivo: ${capitalizeText(refusal.reason)}` : ""}
          {refusal.justification ? ` · Justificativa: ${capitalizeText(refusal.justification)}` : ""}
        </p>
      )}

      <dl className="os-sheet__facts">
        {sheetFacts(f).map((fact) => (
          <div key={fact.label} className={`os-sheet__fact${fact.wide ? " os-sheet__fact--wide" : ""}`}>
            <dt>{fact.label}</dt>
            <dd>
              {fact.value}
              {fact.label === "Cliente" && f.isInfant ? " (criança)" : ""}
            </dd>
          </div>
        ))}
      </dl>

      <h2 className="os-sheet__h">Itens</h2>
      {rows.length === 0 ? (
        <p className="os-sheet__empty">Nenhuma peça escolhida</p>
      ) : (
        <table className="os-sheet__items" aria-label="Itens da OS">
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">
                  {row.title}
                  {row.sold ? <span className="os-sheet__sold"> (venda)</span> : null}
                </th>
                <td>{row.text || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className="os-sheet__h">Pagamento</h2>
      <div className="os-sheet__pay">
        <span>
          Total: <strong>{formatCurrency(toNumber(f.total))}</strong>
        </span>
        <span>
          Sinal: <strong>{formatCurrency(toNumber(f.sinal))}</strong>
        </span>
        <span>
          Restante: <strong>{formatCurrency(toNumber(f.restante))}</strong>
        </span>
        {payments && payments.length > 0 && (
          <span className="os-sheet__pay-lines">
            {payments.map((p) => `${p.kind} · ${p.method} ${formatCurrency(p.amount)}`).join("; ")}
          </span>
        )}
      </div>

      {contract ? (
        <>
          <ContractText contract={clauses} className="os-sheet__clauses" />
          <ContractText contract={declarations} className="os-sheet__declarations" />
        </>
      ) : (
        <p className="os-sheet__empty">Carregando o texto do contrato…</p>
      )}
    </article>
  );
};

OsContractSheet.propTypes = {
  orderId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  form: PropTypes.object.isRequired,
  items: PropTypes.array.isRequired,
  payments: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      kind: PropTypes.string.isRequired,
      method: PropTypes.string.isRequired,
      amount: PropTypes.number.isRequired,
    })
  ),
  brandName: PropTypes.func,
  refusal: PropTypes.shape({ reason: PropTypes.string, justification: PropTypes.string }),
  contract: PropTypes.shape({
    title: PropTypes.string,
    clauses: PropTypes.arrayOf(PropTypes.shape({ titulo: PropTypes.string, texto: PropTypes.string })),
    declarations: PropTypes.arrayOf(PropTypes.string),
  }),
  via: PropTypes.string,
  fontPt: PropTypes.number,
};

export default OsContractSheet;
