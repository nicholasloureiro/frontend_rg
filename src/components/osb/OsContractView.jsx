import { useEffect, useId, useState } from "react";
import ContractText from "./contractText";
import { getCurrentContract } from "../../services/osExtrasService";
import {
  canEdit,
  contractItemLines,
  contractPaymentLines,
  isAdminUser,
  isContractOutdated,
  orderPhase,
} from "../../utils/contractView";
import { formatCurrency } from "../../utils/format";
import { contractVersionLabel } from "../../utils/cancellation";
import { formatDateBR } from "../../utils/dateTime";
import { toNumber } from "../../utils/money";
import { capitalizeText } from "../../utils/capitalizeText";
import { mascaraCPF, formatarTelefoneParaExibicao } from "../../utils/Mascaras";
import { phaseLabel } from "../../utils/orderSearch";
import "./osb.css";

const EDIT_STEPS = [
  { step: "cliente", label: "Editar cliente" },
  { step: "itens", label: "Editar itens" },
  { step: "pagamento", label: "Editar pagamento" },
];

const DASH = "—";

// Contract page of one OS: summary + clause text, printable from any phase.
// Data in, callbacks out — the page decides how to print or which wizard
// step "Editar" opens. `renderPrint(contract)` gets the text this view
// resolved (the OS's own version or the current one) so what goes on paper
// is what is on screen.
export default function OsContractView({
  order,
  user,
  phase,
  onPrint = () => window.print(),
  onEdit,
  onUpgradeContract,
  renderPrint,
  onShare,
  loadCurrentContract = getCurrentContract,
}) {
  const titleId = useId();
  const admin = isAdminUser(user);
  const own = order?.contrato || null;
  const [current, setCurrent] = useState({ status: own && !admin ? "skip" : "loading", data: null });
  const [sharing, setSharing] = useState(false);

  // Staff only need the current text when the OS has none; admins also need
  // it to know whether the OS uses an older version.
  useEffect(() => {
    if (own && !admin) return undefined;
    let alive = true;
    loadCurrentContract()
      .then((data) => alive && setCurrent({ status: "ok", data }))
      .catch(() => alive && setCurrent({ status: "error", data: null }));
    return () => {
      alive = false;
    };
  }, [own, admin, loadCurrentContract]);

  if (!order) return null;
  const os = order.ordem_servico || {};
  const pagamento = os.pagamento || {};
  const contract = own || current.data;
  const client = order.client || {};
  const phone = client.contacts?.[0]?.phone;
  const effectivePhase = phase || orderPhase(order);
  const editable = canEdit({ ...order, phase: effectivePhase }, user);
  const items = contractItemLines(order);
  const payments = contractPaymentLines(order);
  const total = toNumber(order.total_value ?? pagamento.total);
  const pago = toNumber(pagamento.pago_total ?? order.advance_payment);
  const restante = toNumber(order.remaining_payment ?? pagamento.restante);
  const clientName = capitalizeText(client.name || "") || "Cliente";

  return (
    <article className="osb-contract" aria-labelledby={titleId}>
      <header className="osb-contract__header">
        <h1 id={titleId} className="osb-contract__title">
          Contrato — OS #{order.id} · {clientName}
        </h1>
        {effectivePhase && <span className="osb-badge osb-badge--info osb-no-print">{phaseLabel(effectivePhase)}</span>}
      </header>

      <div className="osb-contract__actions osb-no-print">
        <button type="button" className="osb-btn osb-btn--primary" onClick={onPrint}>
          Imprimir
        </button>
        {onShare && (
          <button
            type="button"
            className="osb-btn osb-btn--secondary"
            disabled={!contract || sharing}
            aria-busy={sharing}
            onClick={async () => {
              setSharing(true);
              try {
                await onShare(contract);
              } finally {
                setSharing(false);
              }
            }}
          >
            {sharing ? "Gerando PDF…" : "Enviar no WhatsApp"}
          </button>
        )}
        {editable && onEdit &&
          EDIT_STEPS.map((s) => (
            <button key={s.step} type="button" className="osb-btn osb-btn--secondary" onClick={() => onEdit(s.step)}>
              {s.label}
            </button>
          ))}
        {!editable && <p className="osb-muted osb-contract__readonly">OS {phaseLabel(effectivePhase).toLowerCase()}: só o administrador pode editar.</p>}
      </div>

      {admin && own && isContractOutdated(own, current.data) && (
        <div className="osb-notice osb-no-print osb-contract__upgrade">
          <span>
            Contrato versão {own.version} — a versão atual é a {current.data.version}.
          </span>{" "}
          <button type="button" className="osb-btn osb-btn--secondary osb-btn--small" onClick={() => onUpgradeContract?.(current.data)}>
            Atualizar para a versão atual
          </button>
        </div>
      )}

      <section className="osb-contract__summary" aria-label="Resumo da OS">
        <div className="osb-contract__block">
          <h2>Cliente</h2>
          <dl className="osb-kv">
            <dt>Nome</dt>
            <dd>{clientName}</dd>
            <dt>CPF</dt>
            <dd>{client.cpf ? mascaraCPF(client.cpf) : DASH}</dd>
            <dt>Telefone</dt>
            <dd>{phone ? formatarTelefoneParaExibicao(phone) : DASH}</dd>
          </dl>
        </div>
        <div className="osb-contract__block">
          <h2>Datas</h2>
          <dl className="osb-kv">
            <dt>Pedido</dt>
            <dd>{formatDateBR(order.order_date ?? os.data_pedido)}</dd>
            <dt>Prova</dt>
            <dd>{formatDateBR(order.prova_date ?? os.data_prova)}</dd>
            <dt>Retirada</dt>
            <dd>{formatDateBR(order.retirada_date ?? os.data_retirada)}</dd>
            <dt>Devolução</dt>
            <dd>{formatDateBR(order.devolucao_date ?? os.data_devolucao)}</dd>
            <dt>Evento</dt>
            <dd>
              {order.event_name ? `${capitalizeText(order.event_name)} · ` : ""}
              {formatDateBR(order.event_date ?? os.data_evento)}
            </dd>
          </dl>
        </div>
        <div className="osb-contract__block osb-contract__block--wide">
          <h2>Itens{os.modalidade ? ` · ${os.modalidade}` : ""}</h2>
          {items.length === 0 ? (
            <p className="osb-muted">Nenhum item na OS.</p>
          ) : (
            <ul className="osb-contract__items">
              {items.map((i) => (
                <li key={i.key}>
                  <strong>{i.label}</strong>
                  {i.text ? `: ${i.text}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="osb-contract__block osb-contract__block--wide">
          <h2>Pagamento</h2>
          <dl className="osb-kv osb-kv--money">
            <dt>Total</dt>
            <dd className="osb-num">{formatCurrency(total)}</dd>
            <dt>Pago</dt>
            <dd className="osb-num">{formatCurrency(pago)}</dd>
            <dt>Restante</dt>
            <dd className="osb-num">{formatCurrency(restante)}</dd>
          </dl>
          {payments.length > 0 && (
            <ul className="osb-contract__payments">
              {payments.map((p) => (
                <li key={p.key}>
                  <span>
                    {p.tipo} · {p.forma}
                  </span>
                  <span className="osb-muted">{p.date}</span>
                  <span className="osb-num">{formatCurrency(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {contract && (
        // Staff must see which text this OS was signed under: the fine in the
        // cancellation clause differs between versions (30% vs 50%).
        <p className="osb-muted osb-contract__version" aria-label="Versão do contrato">
          {contractVersionLabel(contract)}
          {!own && " (versão vigente; esta OS ainda não tem versão gravada)"}
          {contract.multa_cancelamento_percentual !== undefined && contract.multa_cancelamento_percentual !== null && (
            <>
              <br />
              Multa por desistência a menos de 30 dias da retirada: {contract.multa_cancelamento_percentual}% do valor
              total.
            </>
          )}
        </p>
      )}
      {contract ? (
        // The shared renderer is a plain article; the landmark keeps the
        // clause text reachable by name for screen readers on this view.
        <section className="osb-contract-text" aria-label="Texto do contrato">
          <ContractText contract={contract} />
        </section>
      ) : current.status === "loading" ? (
        <p className="osb-muted" role="status">
          Carregando texto do contrato…
        </p>
      ) : (
        <p className="osb-error" role="alert">
          Não foi possível carregar o texto do contrato. O resumo acima continua válido; tente abrir de novo.
        </p>
      )}
      {contract && renderPrint ? renderPrint(contract) : null}
    </article>
  );
}
