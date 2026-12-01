import React from "react";
import PropTypes from "prop-types";
import { capitalizeText } from "../../utils/capitalizeText";
import { mascaraCPF, mascaraCEP, formatarTelefoneParaExibicao } from "../../utils/Mascaras";
import { formatCurrency } from "../../utils/format";
import { formatDateBR } from "../../utils/dateTime";
import { toNumber } from "../../utils/money";
import {
  suitPreviewCards,
  accessoryPreviewLines,
  filledDetails,
  previewAddress,
} from "../../utils/osPreview";

// The OS as it is printed: the live preview beside the wizard and the source
// of the PDF (utils/osPdf.js clones #os-preview). Elements marked
// data-pdf-block (or the children of data-pdf-blocks="children") are never
// split across PDF pages, so blocks must not be nested.

const DASH = "—";
const orDash = (value) => (value === null || value === undefined || String(value).trim() === "" ? DASH : value);

const SectionIcon = ({ d }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    style={{ marginRight: "8px", verticalAlign: "middle" }}
  >
    <path d={d} />
  </svg>
);

const ICONS = {
  cliente:
    "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
  itens:
    "M21.6 18.2L13 11.75v-.91c1.65-.49 2.8-2.17 2.43-4.05-.26-1.31-1.3-2.4-2.61-2.7C10.54 3.57 8.5 5.3 8.5 7.5h2c0-.83.67-1.5 1.5-1.5s1.5.67 1.5 1.5c0 .84-.69 1.52-1.53 1.5-.54-.01-.97.45-.97.99v1.76L2.4 18.2c-.77.58-.36 1.8.6 1.8h18c.96 0 1.37-1.22.6-1.8zM6 18l6-4.5 6 4.5H6z",
  pagamento:
    "M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z",
  contrato:
    "M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z",
};

function ItemRows({ items, modalidade, brandName }) {
  const suits = suitPreviewCards(items, { modalidade, brandName });
  const accessories = accessoryPreviewLines(items, { modalidade, brandName });
  const showSold = modalidade === "Aluguel + Venda";
  const rows = [
    ...suits.map((card) => ({
      key: card.uid,
      title: card.title,
      sold: card.sold,
      details: filledDetails(card.details),
    })),
    ...accessories.map((line) => ({
      key: line.key,
      title: line.label,
      sold: showSold && line.sold,
      text: line.value,
    })),
  ];

  if (rows.length === 0) {
    return <p className="os-preview-empty">Nenhuma peça escolhida</p>;
  }

  return (
    <table className="os-print-items" aria-label="Itens da OS">
      <thead>
        <tr>
          <th scope="col">Peça</th>
          <th scope="col">Detalhes</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} data-pdf-block="">
            <th scope="row" className="os-print-item-title">
              {row.title}
              {row.sold && <span className="item-sold">Vendido</span>}
            </th>
            <td className="os-print-item-details">
              {row.details
                ? row.details.length > 0
                  ? row.details.map((d) => (
                      <span key={d.label} className="os-print-detail">
                        <strong>{d.label}:</strong> {d.value}
                      </span>
                    ))
                  : DASH
                : orDash(row.text)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const PaymentItem = ({ label, value, className = "" }) => (
  <div className={`payment-item ${className}`}>
    <span className="payment-label">{label}</span>
    <span className="payment-value">{value}</span>
  </div>
);

const OsPrintPreview = ({ orderId, form, items, payments, brandName, refusal }) => {
  const f = form || {};
  return (
    <div className="preview-card" id="os-preview">
      <div className="preview-header" data-pdf-block="">
        <h2>ORDEM DE SERVIÇO</h2>
        {orderId ? <div className="os-number">OS #{orderId}</div> : null}
      </div>

      {refusal && (refusal.reason || refusal.justification) && (
        <div className="preview-section-group os-print-refusal" data-pdf-block="">
          <h4>OS RECUSADA</h4>
          {refusal.reason && (
            <div className="info-item">
              <span className="label">Motivo:</span>
              <span className="value">{capitalizeText(refusal.reason)}</span>
            </div>
          )}
          {refusal.justification && (
            <div className="info-item">
              <span className="label">Justificativa:</span>
              <span className="value">{capitalizeText(refusal.justification)}</span>
            </div>
          )}
        </div>
      )}

      <div className="preview-section-group" data-pdf-block="">
        <h4 style={{ display: "flex", alignItems: "center" }}>
          <SectionIcon d={ICONS.cliente} />
          CLIENTE
        </h4>
        <div className="info-grid">
          <div className="info-item">
            <span className="label">Nome:</span>
            <span className="value" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              {orDash(capitalizeText(f.nome))}
              {f.isInfant && <span className="badge-infant">Criança</span>}
            </span>
          </div>
          <div className="info-item">
            <span className="label">Telefone:</span>
            <span className="value">{orDash(formatarTelefoneParaExibicao(f.telefone))}</span>
          </div>
          <div className="info-item">
            <span className="label">Email:</span>
            <span className="value">{orDash(f.email)}</span>
          </div>
          <div className="info-item">
            <span className="label">CPF:</span>
            <span className="value">{f.isInfant ? "Criança" : orDash(mascaraCPF(f.cpf || ""))}</span>
          </div>
          <div className="info-item">
            <span className="label">CEP:</span>
            <span className="value">{orDash(mascaraCEP(f.cep || ""))}</span>
          </div>
          <div className="info-item">
            <span className="label">Endereço:</span>
            <span className="value">{previewAddress(f)}</span>
          </div>
        </div>
      </div>

      <div className="preview-section-group">
        <h4 style={{ display: "flex", alignItems: "center" }}>
          <SectionIcon d={ICONS.itens} />
          ITENS
        </h4>
        <ItemRows items={items || []} modalidade={f.tipoPagamento} brandName={brandName} />
      </div>

      <div className="preview-section-group" data-pdf-block="">
        <h4 style={{ display: "flex", alignItems: "center" }}>
          <SectionIcon d={ICONS.pagamento} />
          PAGAMENTO
        </h4>
        <div className="payment-grid">
          <PaymentItem label="Data Pedido:" value={formatDateBR(f.dataPedido)} />
          <PaymentItem label="Data Evento:" value={formatDateBR(f.dataEvento)} />
          <PaymentItem label="Data da Retirada:" value={formatDateBR(f.dataRetirada)} />
          <PaymentItem label="Data da Prova:" value={formatDateBR(f.dataProva)} />
          <PaymentItem label="Data da Devolução:" value={formatDateBR(f.dataDevolucao)} />
          <PaymentItem label="Tipo:" value={orDash(f.tipoPagamento)} />
          <PaymentItem label="Total:" value={formatCurrency(toNumber(f.total))} className="highlight total" />
          <PaymentItem label="Sinal:" value={formatCurrency(toNumber(f.sinal))} className="highlight sinal" />
          <PaymentItem
            label="Restante:"
            value={formatCurrency(toNumber(f.restante))}
            className="highlight restante"
          />
        </div>
        {payments && payments.length > 0 && (
          <ul className="os-print-payments" aria-label="Pagamentos lançados">
            {payments.map((p) => (
              <li key={p.key}>
                <span>
                  {p.kind} · {p.method}
                </span>{" "}
                <span className="os-print-payment-amount">{formatCurrency(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Contrato de Locação */}
      <div className="preview-section-group contract-section">
        <h4
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: "15px",
          }}
        >
          <SectionIcon d={ICONS.contrato} />
          CONTRATO DE LOCAÇÃO
        </h4>
        <div className="contract-content" data-pdf-blocks="children">
          <p>
            <strong>Cláusula 1ª.</strong> É objeto do presente
            contrato a locação dos trajes e acessórios descritos
            acima.
          </p>

          <p>
            <strong>Cláusula 2ª.</strong> A LOCADORA se compromete a
            entregar os trajes e seus respectivos acessórios
            devidamente lavados e passados e em perfeito estado de
            conservação e uso, na data estabelecida no contrato.
          </p>

          <p>
            <strong>Cláusula 3ª.</strong> A desistência do aluguel,
            seja por qualquer motivo, acarretará em um crédito do
            valor integral pago para o locatário que poderá ser
            usado durante o período de 12 meses a partir da
            assinatura do mesmo. A desistência feita com
            antecedência menor de 30 dias da retirada, será cobrada
            uma taxa de 30% do valor da locação.
          </p>

          <p>
            <strong>Cláusula 4ª.</strong> Pedimos para NÃO PASSAR,
            NÃO LAVAR AS ROUPAS, se houver danos, perdas, sob pena
            da lei 8245 de 18/10/91 de arcar com todos prejuízos. Em
            caso de dano irreparável ou perda na devolução, a
            locatária deverá pagar 4 (quatro) vezes o valor do
            aluguel referente aos mesmos.
          </p>

          <p>
            <strong>Cláusula 5ª.</strong> Caso os trajes e/ou
            acessórios sejam devolvidos com excesso de sujeira ou
            manchas que não saiam facilmente, será cobrada uma taxa
            de 100 (cem) reais para a limpeza das peças.
          </p>

          <p>
            <strong>Cláusula 6ª.</strong> As não devoluções dos
            trajes e/ou acessórios na data estipulada serão cobradas
            20% do aluguel, por dia de atraso.
          </p>

          {/* The declaration is what the signature refers to: one block, so
              they never land on different pages. */}
          <div className="contract-closing">
            <p className="contract-declaration">
              Declaro que todos os itens da locação foram entregues em
              perfeito estado de uso e que devolverei os produtos
              locados em perfeita ordem na data estipulada:
            </p>

            <div className="signature-area">
              <div className="signature-line-contract">
                <span>Assinatura:</span>
                <div className="signature-box-contract"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

OsPrintPreview.propTypes = {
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
  brandName: PropTypes.func.isRequired,
  refusal: PropTypes.shape({ reason: PropTypes.string, justification: PropTypes.string }),
};

export default OsPrintPreview;
