import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Header from "../components/Header";
import Button from "../components/Button";
import OsContractView from "../components/osb/OsContractView";
import OsContractPrint from "../components/osb/OsContractPrint";
import { loadBrands } from "../hooks/useOrderPrinter";
import { orderPrintProps } from "../utils/osPrint";
import { sendContractOnWhatsApp } from "../utils/sendContract";
import { serviceOrderService } from "../services/serviceOrderService";
import { useAuth } from "../hooks/useAuth";
import { safeReturnSearch } from "../utils/orderListParams";
import { alertError, toastSuccess } from "../utils/swal";
import { apiErrorMessage } from "../utils/apiError";
import "../styles/OsContrato.css";

// /ordens/:id/contrato — the contract of one OS, from any phase: read,
// print, or jump to the wizard step that holds the data to fix. The list
// passes its tab (the detail has no phase) and where to return to.
const OsContrato = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const from = location.state?.from;
  const listPhase = location.state?.phase;
  const [state, setState] = useState({ status: "loading", order: null });
  const [upgrading, setUpgrading] = useState(false);

  const load = useCallback(() => {
    let alive = true;
    setState((s) => ({ ...s, status: s.order ? "refreshing" : "loading" }));
    serviceOrderService
      .getServiceOrderById(id)
      .then((order) => alive && setState({ status: "ok", order }))
      .catch((error) => {
        console.error("Erro ao carregar o contrato:", error);
        if (alive) setState((s) => ({ ...s, status: "error" }));
      });
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => load(), [load]);

  // Brands only name the pieces on paper; without them the sheet leaves the
  // brand out instead of failing.
  const [brands, setBrands] = useState([]);
  useEffect(() => {
    let alive = true;
    loadBrands().then((list) => alive && setBrands(list));
    return () => {
      alive = false;
    };
  }, []);

  // Same data the PDF uses, so paper and PDF match. Memoised: the print copies
  // re-measure their fit whenever these change.
  const printBase = useMemo(
    () => (state.order ? orderPrintProps(state.order, brands) : null),
    [state.order, brands]
  );
  const renderPrint = useCallback(
    (contract) => (printBase ? <OsContractPrint {...printBase} contract={contract} /> : null),
    [printBase]
  );

  // Same text as the print: the contract the view resolved.
  const onShare = async (contract) => {
    if (!printBase) return;
    try {
      await sendContractOnWhatsApp({
        sheetProps: { ...printBase, contract },
        phone: printBase.form.telefone,
        clientName: printBase.form.nome,
      });
    } catch (error) {
      console.error("Erro ao gerar o PDF do contrato:", error);
      alertError("Não foi possível gerar o PDF", "Tente novamente em instantes.");
    }
  };

  const backToList = () => navigate(`/ordens${safeReturnSearch(from)}`);

  const onEdit = (step) =>
    navigate(`/ordens/${id}?etapa=${step}&voltar=contrato`, { state: { from, phase: listPhase } });

  const onUpgradeContract = async (current) => {
    if (upgrading || !current?.id) return;
    setUpgrading(true);
    try {
      await serviceOrderService.updateServiceOrder(id, { ordem_servico: { contract_template_id: current.id } });
      toastSuccess(`OS #${id} agora usa o contrato versão ${current.version}`);
      load();
    } catch (error) {
      alertError(
        "Não foi possível atualizar o contrato",
        apiErrorMessage(error) || "Tente novamente em instantes."
      );
    } finally {
      setUpgrading(false);
    }
  };

  return (
    <>
      <Header nomeHeader={`Contrato da OS #${id}`} />
      <div className="os-contract-page">
        <div className="os-contract-page__nav osb-no-print">
          <Button text="Voltar à lista" onClick={backToList} variant="light" iconName="arrow-left" className="action-btn1" />
        </div>

        {state.status === "loading" && (
          <div className="d-flex justify-content-center p-5">
            <div className="spinner-border" role="status" aria-label="Carregando contrato"></div>
          </div>
        )}

        {state.status === "error" && !state.order && (
          <div className="os-contract-page__error" role="alert">
            <p>Não foi possível carregar a OS #{id}.</p>
            <Button text="Tentar novamente" onClick={load} variant="primary" iconName="arrow-clockwise" />
          </div>
        )}

        {state.order && (
          <OsContractView
            order={state.order}
            user={user}
            phase={listPhase}
            onPrint={() => window.print()}
            onEdit={onEdit}
            onUpgradeContract={onUpgradeContract}
            renderPrint={renderPrint}
            onShare={onShare}
          />
        )}
      </div>
    </>
  );
};

export default OsContrato;
