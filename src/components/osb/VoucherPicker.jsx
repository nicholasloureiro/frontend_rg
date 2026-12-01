import { useCallback, useEffect, useState } from "react";
import OsbDialog from "./OsbDialog";
import { getClientVouchers } from "../../services/osExtrasService";
import { isVoucherExpired, voucherBalance } from "../../utils/paymentRows";
import { formatCurrency } from "../../utils/format";
import { formatDateBR } from "../../utils/dateTime";

// Lists the client's vouchers with balance. Expired ones stay visible (the
// attendant can tell the client why) but cannot be picked: the backend
// rejects redeeming them.
export default function VoucherPicker({ clientId, clientName, onPick, onClose }) {
  const [state, setState] = useState({ status: "loading", items: [] });

  const load = useCallback(() => {
    setState({ status: "loading", items: [] });
    getClientVouchers(clientId)
      .then((items) => setState({ status: "ok", items }))
      .catch(() => setState({ status: "error", items: [] }));
  }, [clientId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <OsbDialog title={`Vouchers${clientName ? ` de ${clientName}` : " do cliente"}`} onClose={onClose}>
      {state.status === "loading" && (
        <p className="osb-muted" role="status">
          Carregando vouchers…
        </p>
      )}
      {state.status === "error" && (
        <p className="osb-error" role="alert">
          Não foi possível carregar os vouchers.{" "}
          <button type="button" className="osb-link" onClick={load}>
            Tentar novamente
          </button>
        </p>
      )}
      {state.status === "ok" && state.items.length === 0 && (
        <p className="osb-muted">Este cliente não tem voucher com saldo.</p>
      )}
      {state.status === "ok" && state.items.length > 0 && (
        <ul className="osb-pick-list" aria-label="Vouchers do cliente">
          {state.items.map((v) => {
            const expired = isVoucherExpired(v);
            const validade = v.expires_at ?? v.validade;
            return (
              <li key={v.id}>
                <button
                  type="button"
                  className="osb-pick"
                  disabled={expired}
                  onClick={() => onPick(v)}
                  aria-label={`Usar voucher ${v.code}, saldo ${formatCurrency(voucherBalance(v))}${expired ? ", expirado" : ""}`}
                >
                  <span className="osb-pick__main">{v.code}</span>
                  <span className="osb-num">Saldo {formatCurrency(voucherBalance(v))}</span>
                  <span className={expired ? "osb-badge osb-badge--late" : "osb-muted"}>
                    {expired ? "Expirado" : validade ? `Válido até ${formatDateBR(validade)}` : "Sem validade"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </OsbDialog>
  );
}
