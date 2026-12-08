import React, { useState, useEffect, useRef, useMemo, useReducer } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import Button from "../components/Button";
import StepProgressBar from "../components/StepProgressBar";
import "../styles/OrdemServico.css";
import Header from "../components/Header";
import ServiceOrderList from "../components/ServiceOrderList";
import { serviceOrderService } from "../services/serviceOrderService";
import { clientService } from "../services/clientService";
import { mascaraCPF, mascaraCEP } from "../utils/Mascaras";
import { orderToForm, orderToItems, buildOsPayload } from "../utils/osMappers";
import { sameSinal } from "../utils/osPayload";
import { shouldSkipEnterAdvance } from "../utils/formKeyboard";
import { itemsReducer } from "../utils/osItems";
import { soldItemOptions, previewPaymentRows } from "../utils/osPreview";
import { validateOsStep, stepAfterJump } from "../utils/osValidation";
import { saveContractPdf } from "../utils/contractPdf";
import { sendContractOnWhatsApp } from "../utils/sendContract";
import OsPrintPreview from "../components/os/OsPrintPreview";
import { isReadOnly as isOrderReadOnly } from "../utils/orderPhase";
import { safeReturnSearch } from "../utils/orderListParams";
import { preselectAttendant } from "../utils/attendant";
import ItemListStep from "../components/os/ItemListStep";
import AcessoriosStep from "../components/os/AcessoriosStep";
import { capitalizeText } from "../utils/capitalizeText";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";
import Swal from "sweetalert2";
import InputDate from "../components/InputDate";
import { formatCurrency } from "../utils/format";
import { addBusinessDays } from "../utils/addBusinessDays";
import useColors from "../hooks/useColors";
import useBrands from "../hooks/useBrands";
import CustomSelect from "../components/CustomSelect";
import { useAuth } from "../hooks/useAuth";
import { sanitizeCpfInput, cpfError } from "../utils/cpf";
import { mapClientLookup } from "../utils/clientLookup";
import { PHONE_INPUT_PROPS } from "../utils/phone";
import { apiErrorMessage, isCpfErrorMessage } from "../utils/apiError";
import {
  CPF_TAKEN_CODE,
  conflictFromError,
  cpfOwnerConflict,
  fillFromOwner,
  splitDraftWarnings,
} from "../utils/cpfOwner";
import CpfOwnerNotice from "../components/CpfOwnerNotice";
import PaymentRows from "../components/osb/PaymentRows";
import PartnershipToggle from "../components/osb/PartnershipToggle";
import EventPicker from "../components/osb/EventPicker";
import { emptyPaymentRow, validatePaymentRows } from "../utils/paymentRows";
import { sinalRowsFromOrder, sinalRowsToForms } from "../utils/sinalRows";
import { toNumber } from "../utils/money";
import { correctionSavesAsDraft, orderPhase, wizardJump } from "../utils/contractView";
import { correctionPayload, validateCorrection } from "../utils/osCorrection";
import { saveWarnings, saveWarningsAlert, validationDetailLines } from "../utils/saveFeedback";
import UndoCancelModal from "../components/orders/UndoCancelModal";
import { appSwal, toastSuccess } from "../utils/swal";
import { getCurrentContract } from "../services/contractService";

const OrdemServico = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isAdministrator = user?.person?.person_type?.type === 'ADMINISTRADOR';
  const [currentStep, setCurrentStep] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  // The other person who owns the typed CPF ({id, name, message?}); the
  // attendant picks "Usar este cliente" or fixes the CPF before saving.
  const [cpfOwner, setCpfOwner] = useState(null);
  const [loadingOwner, setLoadingOwner] = useState(false);
  const cpfInputRef = useRef(null);
  const cpfCheckRef = useRef(0);
  // What was typed before "Usar este cliente", restored by "Corrigir CPF".
  const typedClientRef = useRef(null);
  const [printing, setPrinting] = useState(false);
  const [attendantPreselected, setAttendantPreselected] = useState(false);
  const [undoCancelOpen, setUndoCancelOpen] = useState(false);
  // Below 1200px the preview sits under the form, collapsed behind "Ver resumo".
  const [previewOpen, setPreviewOpen] = useState(false);
  // ?etapa=…&voltar=contrato: opened from the contract view to fix one thing.
  const jump = wizardJump(location.search);
  // Clause text for orders saved before contract versions (no `contrato`).
  const [currentContract, setCurrentContract] = useState(null);
  const [formData, setFormData] = useState({
    // Cliente
    nome: "",
    telefone: "",
    email: "",
    cpf: "",
    isInfant: false,
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    complemento: "",
    cidade: "",
    // Pagamento
    dataPedido: "",
    dataEvento: "",
    ocasiao: "",
    tipoPagamento: "Aluguel",
    formaPagamento: "",
    total: "",
    sinal: "",
    restante: "",
    dataRetirada: "",
    dataProva: "",
    dataDevolucao: "",
    // Parceria
    isPartnership: false,
    partnershipType: "",
  });

  // Estado para controlar os valores dos inputs em tempo real
  const [inputValues, setInputValues] = useState({
    // Cliente
    nome: "",
    telefone: "",
    email: "",
    cpf: "",
    isInfant: false,
    cep: "",
    rua: "",
    numero: "",
    bairro: "",
    complemento: "",
    cidade: "",
    // Pagamento
    dataPedido: "",
    dataEvento: "",
    ocasiao: "",
    tipoPagamento: "Aluguel",
    formaPagamento: "",
    total: "",
    sinal: "",
    restante: "",
    dataRetirada: "",
    dataProva: "",
    dataDevolucao: "",
  });

  // Sinal lines as PaymentRows edits them (valor/forma/parcelas, plus the
  // ledger id/data of loaded entries); sinalForms is the payload shape.
  const [sinalRows, setSinalRows] = useState(() => [emptyPaymentRow()]);
  const sinalForms = useMemo(() => sinalRowsToForms(sinalRows), [sinalRows]);
  // Paid outside the editable sinal (parcial, restante, voucher, estorno):
  // still counts against the total so Restante matches the list.
  const [otherPaid, setOtherPaid] = useState(0);

  // Every item of the OS (suit pieces and accessories); see
  // docs/adr/0005-os-items-as-arrays.md.
  const [items, dispatchItems] = useReducer(itemsReducer, []);

  // Ref para debounce do cálculo do restante
  const debounceTimeout = useRef();

  const steps = [
    { label: "Cliente" },
    { label: "Paletó" },
    { label: "Camisa" },
    { label: "Calça" },
    { label: "Acessórios" },
    { label: "Pagamento" },
  ];

  const { colors, loading: loadingColors } = useColors(showForm);
  const { brands, loading: loadingBrands } = useBrands(showForm);
  const colorOptions = useMemo(
    () => [
      { value: "", label: "Selecione a cor" },
      ...(Array.isArray(colors) ? colors : []).map((c) => ({
        value: c.combined,
        label: c.combined,
      })),
    ],
    [colors]
  );
  const brandOptions = useMemo(
    () => [
      { value: "", label: "Selecione uma marca" },
      ...(Array.isArray(brands) ? brands : []).map((brand) => ({
        value: brand.id.toString(),
        label: brand.description,
      })),
    ],
    [brands]
  );
  const itemFieldOptions = useMemo(
    () => ({ colorOptions, brandOptions, loadingColors, loadingBrands }),
    [colorOptions, brandOptions, loadingColors, loadingBrands]
  );
  // Per-piece "Vendido" only matters when the OS mixes rental and sale.
  const showVendaFlags = inputValues.tipoPagamento === "Aluguel + Venda";

  const handleInputChange = (field, value) => {
    // Para campos de moeda, tratar valor numérico
    if (field === "total" || field === "sinal") {
      // Remove tudo que não for número
      let raw = value.replace(/[^\d]/g, "");
      if (raw === "") raw = "0";
      // Divide por 100 para considerar centavos
      const valor = (Number(raw) / 100).toFixed(2);
      setInputValues((prev) => ({
        ...prev,
        [field]: valor,
      }));
      // Enter finalizes without a blur, so the payload (built from formData)
      // must already hold what was typed.
      setFormData((prev) => ({ ...prev, [field]: valor }));
      // Debounce para cálculo do restante
      if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
      debounceTimeout.current = setTimeout(() => {
        const total =
          parseFloat(field === "total" ? valor : inputValues.total) || 0;
        const sinal =
          parseFloat(field === "sinal" ? valor : inputValues.sinal) || 0;
        const restante = (total - sinal).toFixed(2);
        setInputValues((prev) => ({
          ...prev,
          restante: restante,
        }));
      }, 400);

      // Limpar erro do campo se foi preenchido corretamente
      if (validationErrors[field]) {
        const newErrors = { ...validationErrors };
        delete newErrors[field];
        setValidationErrors(newErrors);
      }
      return;
    }

    setInputValues((prev) => ({
      ...prev,
      [field]: value,
    }));

    // sincronizar formData para garantir que valores sejam enviados sem depender do blur
    if (!["total", "sinal"].includes(field)) {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }

    // Limpar erro do campo se foi preenchido corretamente
    if (validationErrors[field]) {
      let shouldClear = false;
      const text = String(value ?? "");

      // Para campos obrigatórios simples
      if (
        [
          "nome",
          "telefone",
          "email",
          "cpf",
          "cep",
          "rua",
          "numero",
          "bairro",
          "cidade",
          "dataPedido",
          "dataEvento",
          "dataRetirada",
        ].includes(field)
      ) {
        shouldClear = text.trim() !== "";
      }

      // Para campos de pagamento
      if (["total", "sinal"].includes(field)) {
        shouldClear = parseFloat(value) > 0;
      }

      // Para forma de pagamento (campo removido) — nada a limpar aqui

      if (shouldClear) {
        const newErrors = { ...validationErrors };
        delete newErrors[field];
        setValidationErrors(newErrors);
      }
    }
  };

  const handleInputBlur = async (field, value) => {
    // Para campos de moeda, garantir valor numérico no formData
    if (field === "total" || field === "sinal") {
      setFormData((prev) => ({
        ...prev,
        [field]: inputValues[field],
      }));
      // Calcular restante
      const total =
        parseFloat(field === "total" ? inputValues.total : formData.total) || 0;
      const sinal =
        parseFloat(field === "sinal" ? inputValues.sinal : formData.sinal) || 0;
      const restante = (total - sinal).toFixed(2);
      setFormData((prev) => ({
        ...prev,
        restante: restante,
      }));
      setInputValues((prev) => ({
        ...prev,
        restante: restante,
      }));
      return;
    }

    if (field === "cpf") {
      const cpf = sanitizeCpfInput(value);
      setFormData((prev) => ({ ...prev, cpf }));
      if (inputValues.isInfant) return;
      // An empty CPF is reported by the step validation; on blur only flag
      // what the attendant actually typed.
      const message = cpf ? cpfError(cpf) : null;
      setValidationErrors((prev) => {
        const next = { ...prev };
        if (message) next.cpf = message;
        else delete next.cpf;
        return next;
      });
      if (message || !cpf) return;

      // Filling the form from whoever owned the CPF (and saving) used to hand
      // the OS to that person and rename them. Only ask here; nothing is
      // filled until the attendant picks "Usar este cliente".
      const check = ++cpfCheckRef.current;
      try {
        const validation = await clientService.validarCPF(cpf);
        if (check !== cpfCheckRef.current) return;
        const owner = cpfOwnerConflict(validation, selectedOrder?.client?.id);
        setCpfOwner((prev) => (owner && prev?.id === owner.id ? prev : owner));
      } catch (error) {
        // The check is a courtesy: the save still gets the server's 409.
        console.error("Erro ao verificar o CPF:", error);
      }
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // A changed CPF (or the criança box) invalidates both the warning and the
  // choice: "Usar este cliente" was about one specific person.
  const clearCpfOwner = () => {
    cpfCheckRef.current += 1;
    typedClientRef.current = null;
    setCpfOwner(null);
    setFormData((prev) => (prev.clienteExistenteId ? { ...prev, clienteExistenteId: undefined } : prev));
  };

  const ownerChosen = Boolean(cpfOwner) && formData.clienteExistenteId === cpfOwner.id;

  const handleUseOwner = async () => {
    if (!cpfOwner) return;
    setLoadingOwner(true);
    try {
      const found = mapClientLookup(await clientService.buscarPorCPF(formData.cpf));
      const owner = found || { nome: cpfOwner.name };
      typedClientRef.current = { ...inputValues };
      setInputValues((prev) => fillFromOwner(prev, owner));
      setFormData((prev) => ({ ...fillFromOwner(prev, owner), clienteExistenteId: cpfOwner.id }));
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next.cpf;
        delete next.nome;
        if (owner.telefone) delete next.telefone;
        return next;
      });
    } catch (error) {
      console.error("Erro ao carregar o cadastro do cliente:", error);
      appSwal.fire({
        icon: "error",
        title: "Não foi possível carregar o cadastro",
        text: apiErrorMessage(error, "Confira a conexão e clique em “Usar este cliente” de novo."),
        confirmButtonText: "Entendi",
      });
    } finally {
      setLoadingOwner(false);
    }
  };

  const handleFixCpf = () => {
    const typed = typedClientRef.current;
    if (typed && ownerChosen) {
      // Give back what was typed before the owner's record replaced it.
      const restore = (prev) => ({
        ...prev,
        nome: typed.nome,
        telefone: typed.telefone,
        email: typed.email,
        cep: typed.cep,
        rua: typed.rua,
        numero: typed.numero,
        bairro: typed.bairro,
        cidade: typed.cidade,
        complemento: typed.complemento,
      });
      setInputValues(restore);
      setFormData(restore);
    }
    clearCpfOwner();
    setValidationErrors((prev) => {
      const next = { ...prev };
      delete next.cpf;
      return next;
    });
    const input = cpfInputRef.current;
    if (input) {
      input.focus();
      input.select();
    }
  };

  // Once saved with the choice, the owner is this OS's client: the next check
  // compares against them and no warning is due.
  const afterSaveLinkedOwner = (sentOwnerId) => {
    if (!sentOwnerId) return;
    setSelectedOrder((prev) => (prev ? { ...prev, client: { ...(prev.client || {}), id: sentOwnerId } } : prev));
    typedClientRef.current = null;
    setCpfOwner(null);
    setFormData((prev) => ({ ...prev, clienteExistenteId: undefined }));
  };

  const handleSelectChange = (field, value) => {
    setInputValues((prev) => ({
      ...prev,
      [field]: value,
    }));
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    // A sale has no return; it keeps its event (and that event's date).
    if (field === "tipoPagamento" && value === "Venda") {
      handleInputChange("dataDevolucao", "");
    }

    // Limpar erro do campo quando uma opção válida é selecionada
    if (value && validationErrors[field]) {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  // Atualiza restante e sincroniza formData.sinal
  useEffect(() => {
    const total = parseFloat(inputValues.total) || 0;
    const sinalTotal = sinalForms.reduce((sum, f) => sum + toNumber(f.amount), 0);
    const restante = total - otherPaid - sinalTotal;
    const restanteStr = restante.toFixed(2);
    // atualizar estados
    setInputValues((prev) => ({
      ...prev,
      restante: restanteStr,
      sinal: sinalTotal.toFixed(2),
    }));
    setFormData((prev) => ({
      ...prev,
      restante: restanteStr,
      sinal: sinalTotal.toFixed(2),
    }));
  }, [sinalForms, inputValues.total, otherPaid]);

  const changeSinalRows = (rows) => {
    setSinalRows(rows);
    // The row errors are recomputed on the next Próximo/Finalizar.
    setValidationErrors((prev) => {
      const next = { ...prev };
      for (const key of Object.keys(next)) if (key.startsWith("sinal")) delete next[key];
      return next;
    });
  };

  // Sincronizar formData com inputValues quando restante for calculado
  useEffect(() => {
    if (inputValues.restante !== formData.restante) {
      setFormData((prev) => ({
        ...prev,
        restante: inputValues.restante,
      }));
    }
  }, [inputValues.restante, formData.restante]);

  useEffect(() => {
    // Só calcula a data de devolução se:
    // 1. Há uma data de evento
    // 2. A data de devolução está vazia (para não sobrescrever dados da API)
    // 3. Não está em modo de carregamento
    // 4. Modalidade não é "Venda" (Venda não precisa de datas de evento/devolução)
    if (
      inputValues.dataEvento &&
      !inputValues.dataDevolucao &&
      !loading &&
      inputValues.tipoPagamento !== "Venda"
    ) {
      // Pequeno delay para garantir que os dados da API foram carregados
      const timer = setTimeout(() => {
        const devolucao = addBusinessDays(
          new Date(inputValues.dataEvento + "T00:00:00"),
          2
        );
        const devolucaoIso = devolucao.toISOString().split("T")[0];
        setInputValues((prev) => ({
          ...prev,
          dataDevolucao: devolucaoIso,
        }));
        setFormData((prev) => ({
          ...prev,
          dataDevolucao: devolucaoIso,
        }));
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [inputValues.dataEvento, inputValues.dataDevolucao, loading, inputValues.tipoPagamento]);

  // Função para carregar uma ordem específica por ID
  const loadOrderById = async (orderId) => {
    setLoading(true);
    setError(null);
    try {
      const order = await serviceOrderService.getServiceOrderById(orderId);
      setSelectedOrder(order);
      handleSelectOrder(order);
    } catch (error) {
      console.error("Erro ao carregar ordem de serviço:", error);
      setError(
        "Não foi possível carregar a ordem de serviço. Tente novamente."
      );
      Swal.fire({
        icon: "error",
        title: "Erro ao carregar ordem de serviço",
        text: "Não foi possível carregar a ordem de serviço.",
        timer: 2000,
        showConfirmButton: false,
      });
      setTimeout(() => {
        handleBackToList();
      }, 1000);
    } finally {
      setLoading(false);
    }
  };

  // Carregar ordens ao montar o componente
  useEffect(() => {
    // Se há um ID na URL, carrega a ordem específica; a lista busca os próprios dados
    if (id) {
      loadOrderById(id);
    } else {
      // /ordens and /ordens/:id share this instance: the browser's Back only
      // drops the id, so the open form has to be closed here.
      setShowForm(false);
      setSelectedOrder(null);
      setCurrentStep(0);
    }
  }, [id]);

  // Sinal rows as last loaded or saved; an untouched sinal is not re-sent (see sameSinal).
  const storedSinalRef = useRef(null);

  // Função para selecionar uma ordem da lista
  const handleSelectOrder = (order) => {
    setSelectedOrder(order);
    // A closed OS opened by an admin to fix data keeps its attendant as is.
    const attendant = isOrderReadOnly(order, location.state?.phase)
      ? { employeeId: order.ordem_servico?.employee_id ?? null, preselected: false }
      : preselectAttendant(order.ordem_servico?.employee_id, user);
    const mappedData = { ...orderToForm(order), employeeId: attendant.employeeId };
    setAttendantPreselected(attendant.preselected);
    const sinal = sinalRowsFromOrder(order);
    storedSinalRef.current = sinalRowsToForms(sinal.rows);
    dispatchItems({ type: "hydrate", items: orderToItems(order) });

    setFormData(mappedData);
    setInputValues(mappedData);
    cpfCheckRef.current += 1;
    typedClientRef.current = null;
    setCpfOwner(null);
    setSinalRows(sinal.rows);
    setOtherPaid(sinal.otherPaid);
    const startStep = wizardJump(location.search).step;
    visitedStepsRef.current = new Set([startStep]);
    setCurrentStep(startStep);
    setShowForm(true);
  };

  // Steps opened since the OS loaded: a correction from the contract checks
  // and sends only these (see osCorrection).
  const visitedStepsRef = useRef(new Set([0]));
  useEffect(() => {
    visitedStepsRef.current.add(currentStep);
  }, [currentStep]);

  useEffect(() => {
    if (!selectedOrder || selectedOrder.contrato || currentContract) return undefined;
    let alive = true;
    getCurrentContract()
      .then((data) => alive && setCurrentContract(data))
      .catch((err) => console.error("Erro ao carregar o contrato atual:", err));
    return () => {
      alive = false;
    };
  }, [selectedOrder, currentContract]);

  const contractState = { from: location.state?.from, phase: location.state?.phase };
  const openContract = () => navigate(`/ordens/${selectedOrder.id}/contrato`, { state: contractState });

  // Função para voltar à listagem
  const handleBackToList = () => {
    setShowForm(false);
    setSelectedOrder(null);
    setCurrentStep(0);
    // Back to the tab, page and filters the attendant opened this OS from.
    navigate(`/ordens${safeReturnSearch(location.state?.from)}`);
  };

  // `loading` is React state, so Enter and a click in the same tick both see
  // it as false; a ref flips synchronously and blocks the second submit.
  const submittingRef = useRef(false);

  // The backend rejects bad CPFs with a pt-BR message; show it and send the
  // attendant back to the Cliente step where the field lives.
  const showSaveError = (error, fallback, payload) => {
    // CPF of another person (409): the server's message goes next to the CPF
    // field with the two choices, not into a dialog that hides the field.
    const conflict = conflictFromError(error);
    if (conflict) {
      setCpfOwner(conflict.person ? { ...conflict.person, message: conflict.message } : null);
      setFormData((prev) => ({ ...prev, clienteExistenteId: undefined }));
      setValidationErrors({ cpf: conflict.message });
      setCurrentStep(0);
      return;
    }
    const message = apiErrorMessage(error);
    if (isCpfErrorMessage(message)) {
      setValidationErrors({ cpf: message });
      setCurrentStep(0);
    }
    // "Dados inválidos" alone does not say which field to shorten.
    const details = validationDetailLines(error, payload);
    const body = details.length
      ? {
          title: "Nada foi salvo. Confira estes campos",
          html: saveWarningsAlert(details.map((line) => ({ code: "campo", message: line }))).html,
        }
      : { title: "Erro!", text: message || fallback };
    Swal.fire({
      icon: "error",
      ...body,
      ...(message
        ? { confirmButtonText: "OK", confirmButtonColor: "#d33" }
        : { timer: 3000, showConfirmButton: false }),
    });
  };

  // Shows what the server did not store (items over a column limit, CPF,
  // event, partnership…) and sends the attendant to the CPF when that is what
  // was dropped. A CPF of another person also brings back the owner notice
  // with "Usar este cliente". Returns true when there was something.
  const showSaveWarnings = (response) => {
    const warnings = saveWarnings(response);
    if (warnings.length === 0) return false;
    const { cpf } = splitDraftWarnings(response);
    const listed = [...warnings];
    if (cpf) {
      if (cpf.code === CPF_TAKEN_CODE && cpf.person) {
        setCpfOwner({ ...cpf.person, message: cpf.message });
      }
      setValidationErrors({ cpf: cpf.message });
      setCurrentStep(0);
      if (cpf.code === CPF_TAKEN_CODE) {
        listed.push({
          code: "cliente_nao_gravado",
          message:
            "Os dados do cliente não foram gravados: escolha “Usar este cliente” ou corrija o CPF na etapa Cliente.",
        });
      }
    }
    Swal.fire({ ...saveWarningsAlert(listed), confirmButtonText: "Entendi", confirmButtonColor: "#1F3B4D" });
    return true;
  };

  // A save sent with "Usar este cliente" linked the owner unless the server
  // still answered with a CPF warning (draft only; strict refuses with 409).
  const linkedOwnerAfterSave = (payload, response) =>
    payload.cliente?.usar_cliente_existente && !splitDraftWarnings(response).cpf ? payload.cliente.id : null;

  // Função para finalizar a OS
  // Saving runs the Cliente and Pagamento checks wherever the attendant is:
  // the stepper and ?etapa= can skip steps, Próximo is not the only way here.
  const firstInvalidStep = () => {
    for (const step of [0, 5]) {
      const errors = validateStep(step);
      if (Object.keys(errors).length > 0) return { step, errors };
    }
    return null;
  };

  // A saved sinal row only gets its ledger id from the server. Without it a
  // second sinal edit in the same visit goes through the backend's id-less
  // path, which refuses the save when the ledger also has parcial/restante.
  // Re-read the payments after a save that sent the sinal; the rest of the
  // form stays as the attendant left it.
  const refreshSinalAfterSave = async (orderId, sentForms) => {
    storedSinalRef.current = sentForms;
    try {
      const order = await serviceOrderService.getServiceOrderById(orderId);
      const sinal = sinalRowsFromOrder(order);
      storedSinalRef.current = sinalRowsToForms(sinal.rows);
      setSelectedOrder(order);
      setSinalRows(sinal.rows);
      setOtherPaid(sinal.otherPaid);
    } catch (error) {
      console.error("Erro ao recarregar os pagamentos da OS:", error);
    }
  };

  const handleFinalizeOS = async () => {
    // New OS only come from Triagem, so this screen always edits an existing one.
    if (!selectedOrder || submittingRef.current) return;
    const invalid = firstInvalidStep();
    if (invalid) {
      setCurrentStep(invalid.step);
      setValidationErrors(invalid.errors);
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    let payload;
    try {
      payload = buildOsPayload({
        form: formData,
        items,
        sinalForms,
        keepStoredSinal: sameSinal(storedSinalRef.current, sinalForms),
        otherPaid,
        isAdmin: isAdministrator,
      });
      const response = await serviceOrderService.updateServiceOrder(selectedOrder.id, payload);
      afterSaveLinkedOwner(linkedOwnerAfterSave(payload, response));
      if (payload.ordem_servico.pagamento.sinal.pagamentos) {
        await refreshSinalAfterSave(selectedOrder.id, sinalForms);
      }
      if (showSaveWarnings(response)) return;
      Swal.fire({
        icon: "success",
        title: "Sucesso!",
        text: "Ordem de serviço atualizada com sucesso!",
        showCancelButton: true,
        confirmButtonText: "Imprimir OS",
        cancelButtonText: "Fechar",
        confirmButtonColor: "#1F3B4D",
        reverseButtons: true,
      }).then((result) => {
        if (result.isConfirmed) {
          handlePrint();
        }
      });
    } catch (error) {
      console.error("Erro ao salvar ordem de serviço:", error);
      showSaveError(
        error,
        "Não foi possível salvar a ordem de serviço. Verifique sua conexão e tente novamente.",
        payload
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedOrder || submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    let payload;
    try {
      payload = buildOsPayload({
        form: formData,
        items,
        sinalForms,
        draft: true,
        keepStoredSinal: sameSinal(storedSinalRef.current, sinalForms),
        otherPaid,
        isAdmin: isAdministrator,
      });
      const response = await serviceOrderService.updateServiceOrder(selectedOrder.id, payload, true);
      afterSaveLinkedOwner(linkedOwnerAfterSave(payload, response));
      if (payload.ordem_servico.pagamento.sinal.pagamentos) {
        await refreshSinalAfterSave(selectedOrder.id, sinalForms);
      }
      if (showSaveWarnings(response)) return;
      Swal.fire({
        icon: "success",
        title: "Rascunho salvo!",
        text: "Os dados foram salvos sem alterar a fase da OS.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Erro ao salvar rascunho:", error);
      showSaveError(error, "Não foi possível salvar o rascunho.", payload);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const validateStep = (step) => {
    const errors = validateOsStep(step, inputValues, { items, sinalForms });
    // An untouched loaded sinal is not re-sent (sameSinal), so it is not
    // re-validated either: a legacy method string must not block the save.
    if (
      step === 5 &&
      !sameSinal(storedSinalRef.current, sinalForms) &&
      !validatePaymentRows(sinalRows).valid
    ) {
      errors.sinalRows = "Confira as formas de pagamento do sinal.";
    }
    return errors;
  };
  const validateFields = () => validateStep(currentStep);

  // "Salvar e voltar ao contrato": strict save unless that would move a
  // pending OS to production (see correctionSavesAsDraft).
  const handleSaveCorrection = async () => {
    if (!selectedOrder || submittingRef.current) return;
    const draft = correctionSavesAsDraft(selectedOrder, location.state?.phase, {
      sale: ["Venda", "Compra"].includes(formData.tipoPagamento),
    });
    const visited = [...visitedStepsRef.current];
    const pagamentoRowsError = validateStep(5).sinalRows;
    const invalid = validateCorrection(inputValues, {
      visited,
      draft,
      closed: ["FINALIZADO", "RECUSADA", "CANCELADA"].includes(
        location.state?.phase || orderPhase(selectedOrder)
      ),
      items,
      sinalForms,
      extraErrors: pagamentoRowsError ? { 5: { sinalRows: pagamentoRowsError } } : {},
    });
    if (invalid) {
      setCurrentStep(invalid.step);
      setValidationErrors(invalid.errors);
      return;
    }
    submittingRef.current = true;
    setLoading(true);
    let payload;
    try {
      payload = correctionPayload(
        buildOsPayload({
          form: formData,
          items,
          sinalForms,
          draft,
          keepStoredSinal: sameSinal(storedSinalRef.current, sinalForms),
          otherPaid,
          isAdmin: isAdministrator,
        }),
        visited
      );
      const response = await serviceOrderService.updateServiceOrder(selectedOrder.id, payload, draft);
      storedSinalRef.current = sinalForms;
      afterSaveLinkedOwner(linkedOwnerAfterSave(payload, response));
      // Something was not stored: stay here so it can be fixed, instead of
      // returning to a contract that still shows the old value.
      if (showSaveWarnings(response)) return;
      toastSuccess(`OS #${selectedOrder.id} salva`);
      openContract();
    } catch (error) {
      console.error("Erro ao salvar correção:", error);
      showSaveError(error, "Não foi possível salvar a OS. Tente novamente.", payload);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      const errors = validateFields();
      if (Object.keys(errors).length === 0) {
        setValidationErrors({});
        setCurrentStep(currentStep + 1);
      } else {
        setValidationErrors(errors);
      }
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setValidationErrors({});
      setCurrentStep(currentStep - 1);
    }
  };

  const goToStep = (target) => {
    if (target === currentStep) return;
    const errors = target > currentStep ? validateFields() : {};
    const next = stepAfterJump(currentStep, target, errors);
    setValidationErrors(next === currentStep ? errors : {});
    setCurrentStep(next);
  };

  // Enter on a normal input advances to the next step (or finalizes on the last
  // one). Skips textareas (Enter = newline) and CustomSelect dropdowns (Enter
  // is part of their own selection UX). Shift+Enter is always passed through.
  const formContentRef = useRef(null);
  const handleFormKeyDown = (e) => {
    if (e.key !== "Enter" || e.shiftKey || loading || submittingRef.current) return;
    if (shouldSkipEnterAdvance(e.target)) return;
    e.preventDefault();
    if (currentStep < steps.length - 1) {
      nextStep();
    } else if (jump.backToContract) {
      handleSaveCorrection();
    } else {
      handleFinalizeOS();
    }
  };

  // Cursor lands in the first input of the new step so staff can start typing
  // immediately after pressing Enter / clicking Próximo.
  useEffect(() => {
    if (!formContentRef.current) return;
    const focusable = formContentRef.current.querySelector(
      "input:not([disabled]):not([type='hidden']), textarea:not([disabled]), select:not([disabled])"
    );
    focusable?.focus?.();
  }, [currentStep]);

  const renderStepContent = () => {
    switch (currentStep) {
      case 0: // Cliente
        return (
          <div className="step-content">
            <h3>Informações do Cliente</h3>
            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="os-nome">
                  Nome <span style={{ color: "red" }}>*</span>
                </label>
                <input
                  id="os-nome"
                  type="text"
                  value={capitalizeText(inputValues.nome)}
                  onChange={(e) => handleInputChange("nome", e.target.value)}
                  onBlur={(e) => handleInputBlur("nome", e.target.value)}
                  placeholder="Digite o nome completo"
                  className={validationErrors.nome ? "error" : ""}
                  // The server keeps the chosen record's name; an edit here
                  // would be dropped without a word.
                  readOnly={ownerChosen}
                  aria-describedby={ownerChosen ? "os-cpf-owner" : undefined}
                />
                {ownerChosen && (
                  <small className="cpf-owner-hint">Nome do cadastro existente. Para mudar, use a tela Clientes.</small>
                )}
                {validationErrors.nome && (
                  <div className="error-message">{validationErrors.nome}</div>
                )}
              </div>
              <div className="form-group">
                <label>
                  Telefone <span style={{ color: "red" }}>*</span>
                </label>
                <PhoneInput
                  {...PHONE_INPUT_PROPS}
                  value={inputValues.telefone}
                  // PhoneInput reports a cleared field as undefined; the
                  // validators call .trim() on it.
                  onChange={(value) => handleInputChange("telefone", value || "")}
                  onBlur={() =>
                    handleInputBlur("telefone", inputValues.telefone || "")
                  }
                  className={validationErrors.telefone ? "error" : ""}
                />
                {validationErrors.telefone && (
                  <div className="error-message">
                    {validationErrors.telefone}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="os-email">Email</label>
                <input
                  id="os-email"
                  type="email"
                  value={inputValues.email}
                  onChange={(e) => handleInputChange("email", e.target.value)}
                  onBlur={(e) => handleInputBlur("email", e.target.value)}
                  placeholder="Digite o email"
                  className={validationErrors.email ? "error" : ""}
                />
                {validationErrors.email && (
                  <div className="error-message">{validationErrors.email}</div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="os-cpf">
                  CPF {!inputValues.isInfant && <span style={{ color: "red" }}>*</span>}
                </label>
                <input
                  id="os-cpf"
                  ref={cpfInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={14}
                  value={inputValues.isInfant ? "" : mascaraCPF(inputValues.cpf)}
                  onChange={(e) => {
                    const cpf = sanitizeCpfInput(e.target.value);
                    if (cpf !== inputValues.cpf) clearCpfOwner();
                    handleInputChange("cpf", cpf);
                  }}
                  onBlur={(e) => handleInputBlur("cpf", e.target.value)}
                  placeholder={inputValues.isInfant ? "Criança (sem CPF)" : "000.000.000-00"}
                  className={validationErrors.cpf ? "error" : ""}
                  disabled={inputValues.isInfant}
                />
                {validationErrors.cpf && !(cpfOwner && !ownerChosen) && (
                  <div className="error-message">{validationErrors.cpf}</div>
                )}
                {cpfOwner && !inputValues.isInfant && (
                  <div id="os-cpf-owner">
                    <CpfOwnerNotice
                      owner={cpfOwner}
                      chosen={ownerChosen}
                      message={validationErrors.cpf || cpfOwner.message || ""}
                      subject="A OS"
                      onUse={handleUseOwner}
                      onFix={handleFixCpf}
                      busy={loadingOwner}
                    />
                  </div>
                )}
                <div className="infant-checkbox" style={{ marginTop: "8px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "12px", color: "var(--color-text-secondary)" }}>
                    <input
                      type="checkbox"
                      checked={inputValues.isInfant}
                      onChange={(e) => {
                        const isChecked = e.target.checked;
                        if (isChecked) clearCpfOwner();
                        setInputValues(prev => ({
                          ...prev,
                          isInfant: isChecked,
                          cpf: isChecked ? "" : prev.cpf
                        }));
                        setFormData(prev => ({
                          ...prev,
                          isInfant: isChecked,
                          cpf: isChecked ? "" : prev.cpf
                        }));
                        // Limpar erro do CPF quando marcar como criança
                        if (isChecked && validationErrors.cpf) {
                          setValidationErrors(prev => {
                            const newErrors = { ...prev };
                            delete newErrors.cpf;
                            return newErrors;
                          });
                        }
                      }}
                      style={{ cursor: "pointer" }}
                    />
                    Cliente é criança (sem CPF)
                  </label>
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="os-cep">CEP</label>
                <input
                  id="os-cep"
                  type="text"
                  value={mascaraCEP(inputValues.cep)}
                  onChange={(e) => handleInputChange("cep", e.target.value)}
                  onBlur={(e) => handleInputBlur("cep", e.target.value)}
                  placeholder="00000-000"
                  className={validationErrors.cep ? "error" : ""}
                />
                {validationErrors.cep && (
                  <div className="error-message">{validationErrors.cep}</div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="os-rua">Endereço</label>
                <input
                  id="os-rua"
                  type="text"
                  value={capitalizeText(inputValues.rua)}
                  onChange={(e) => handleInputChange("rua", e.target.value)}
                  onBlur={(e) => handleInputBlur("rua", e.target.value)}
                  placeholder="Nome da rua"
                  className={validationErrors.rua ? "error" : ""}
                />
                {validationErrors.rua && (
                  <div className="error-message">{validationErrors.rua}</div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="os-numero">Número</label>
                <input
                  id="os-numero"
                  type="text"
                  value={inputValues.numero}
                  onChange={(e) => handleInputChange("numero", e.target.value)}
                  onBlur={(e) => handleInputBlur("numero", e.target.value)}
                  placeholder="Número"
                  className={validationErrors.numero ? "error" : ""}
                />
                {validationErrors.numero && (
                  <div className="error-message">{validationErrors.numero}</div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="os-bairro">Bairro</label>
                <input
                  id="os-bairro"
                  type="text"
                  value={capitalizeText(inputValues.bairro)}
                  onChange={(e) => handleInputChange("bairro", e.target.value)}
                  onBlur={(e) => handleInputBlur("bairro", e.target.value)}
                  placeholder="Nome do bairro"
                  className={validationErrors.bairro ? "error" : ""}
                />
                {validationErrors.bairro && (
                  <div className="error-message">{validationErrors.bairro}</div>
                )}
              </div>
              <div className="form-group">
                <label htmlFor="os-complemento">Complemento</label>
                <input
                  id="os-complemento"
                  type="text"
                  value={capitalizeText(inputValues.complemento)}
                  onChange={(e) =>
                    handleInputChange("complemento", e.target.value)
                  }
                  onBlur={(e) => handleInputBlur("complemento", e.target.value)}
                  placeholder="Apartamento, casa, etc."
                />
              </div>
              <div className="form-group">
                <label htmlFor="os-cidade">Cidade</label>
                <input
                  id="os-cidade"
                  type="text"
                  value={capitalizeText(inputValues.cidade)}
                  onChange={(e) => handleInputChange("cidade", e.target.value)}
                  onBlur={(e) => handleInputBlur("cidade", e.target.value)}
                  placeholder="Nome da cidade"
                  className={validationErrors.cidade ? "error" : ""}
                />
                {validationErrors.cidade && (
                  <div className="error-message">{validationErrors.cidade}</div>
                )}
              </div>
            </div>
          </div>
        );

      case 1:
        return (
          <ItemListStep
            tipo="paleto"
            title="Detalhes do Paletó"
            items={items}
            dispatch={dispatchItems}
            showVenda={showVendaFlags}
            options={itemFieldOptions}
          />
        );

      case 2:
        return (
          <ItemListStep
            tipo="camisa"
            title="Detalhes da Camisa"
            items={items}
            dispatch={dispatchItems}
            showVenda={showVendaFlags}
            options={itemFieldOptions}
          />
        );

      case 3:
        return (
          <ItemListStep
            tipo="calca"
            title="Detalhes da Calça"
            items={items}
            dispatch={dispatchItems}
            showVenda={showVendaFlags}
            options={itemFieldOptions}
          />
        );

      case 4:
        return (
          <AcessoriosStep
            items={items}
            dispatch={dispatchItems}
            showVenda={showVendaFlags}
            options={itemFieldOptions}
          />
        );

      case 5: { // Pagamento
        const isVenda = inputValues.tipoPagamento === "Venda";
        return (
          <div className="step-content">
            <h3>Informações de Pagamento</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>
                  Data do Pedido <span style={{ color: "red" }}>*</span>
                </label>
                <InputDate
                  selectedDate={
                    inputValues.dataPedido
                      ? new Date(inputValues.dataPedido + "T00:00:00")
                      : null
                  }
                  onDateChange={(date) => {
                    const isoDate = date
                      ? date.toISOString().split("T")[0]
                      : "";
                    handleInputChange("dataPedido", isoDate);
                    handleInputBlur("dataPedido", isoDate);
                  }}
                  placeholderText="Selecione a data do pedido"
                  className={validationErrors.dataPedido ? "error" : ""}
                />
                {validationErrors.dataPedido && (
                  <div className="error-message">
                    {validationErrors.dataPedido}
                  </div>
                )}
              </div>
              {/* One picker for the event: its date fills "Data do evento" (the
                  devolução suggestion and the retirada check use it) and the
                  save sends event_id, null to unlink. Sales keep their event. */}
              <div className="os-step-wide">
                <EventPicker
                  value={
                    formData.eventId
                      ? { id: formData.eventId, name: formData.eventName, event_date: formData.dataEvento }
                      : null
                  }
                  onChange={(ev) => {
                    const date = ev?.event_date ? String(ev.event_date).slice(0, 10) : "";
                    const patch = { eventId: ev?.id ?? null, eventName: ev?.name ?? "", dataEvento: date };
                    setFormData((f) => ({ ...f, ...patch }));
                    setInputValues((v) => ({ ...v, ...patch }));
                    if (validationErrors.dataRetirada) {
                      setValidationErrors((prev) => {
                        const next = { ...prev };
                        delete next.dataRetirada;
                        return next;
                      });
                    }
                  }}
                />
              </div>
              <div className="form-group">
                <label>
                  Data da Retirada <span style={{ color: "red" }}>*</span>
                </label>
                <InputDate
                  selectedDate={
                    inputValues.dataRetirada
                      ? new Date(inputValues.dataRetirada + "T00:00:00")
                      : null
                  }
                  onDateChange={(date) => {
                    const isoDate = date
                      ? date.toISOString().split("T")[0]
                      : "";
                    handleInputChange("dataRetirada", isoDate);
                    handleInputBlur("dataRetirada", isoDate);
                  }}
                  placeholderText="Selecione a data da retirada"
                  className={validationErrors.dataRetirada ? "error" : ""}
                />
                {validationErrors.dataRetirada && (
                  <div className="error-message">
                    {validationErrors.dataRetirada}
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Data da Prova</label>
                <InputDate
                  selectedDate={
                    inputValues.dataProva
                      ? new Date(inputValues.dataProva + "T00:00:00")
                      : null
                  }
                  onDateChange={(date) => {
                    const isoDate = date
                      ? date.toISOString().split("T")[0]
                      : "";
                    handleInputChange("dataProva", isoDate);
                    handleInputBlur("dataProva", isoDate);
                  }}
                  placeholderText="Selecione a data da prova"
                />
              </div>
              {!isVenda && (
                <div
                  className={`form-group ${
                    validationErrors.dataDevolucao ? "error" : ""
                  }`}
                >
                  <label>
                    Data da Devolução <span style={{ color: "red" }}>*</span>
                  </label>
                  <InputDate
                    selectedDate={
                      inputValues.dataDevolucao
                        ? new Date(inputValues.dataDevolucao + "T00:00:00")
                        : null
                    }
                    onDateChange={(date) => {
                      const isoDate = date
                        ? date.toISOString().split("T")[0]
                        : "";
                      handleInputChange("dataDevolucao", isoDate);
                      handleInputBlur("dataDevolucao", isoDate);
                    }}
                    placeholderText="Selecione a data da devolução"
                    className={validationErrors.dataDevolucao ? "error" : ""}
                  />
                  {validationErrors.dataDevolucao && (
                    <div className="error-message">
                      {validationErrors.dataDevolucao}
                    </div>
                  )}
                </div>
              )}

              <div className="form-group">
                <label>
                  Modalidade <span style={{ color: "red" }}>*</span>
                </label>
                <CustomSelect
                  value={inputValues.tipoPagamento}
                  onChange={(value) =>
                    handleSelectChange("tipoPagamento", value)
                  }
                  options={[
                    { value: "Aluguel", label: "Aluguel" },
                    { value: "Venda", label: "Venda" },
                  ]}
                  placeholder="Selecione a modalidade"
                  searchPlaceholder="Pesquisar modalidade..."
                />
              </div>
              {/* Campo 'Forma de Pagamento' removido — uso das formas agora ocorre por linha em 'Sinal' */}
              {inputValues.tipoPagamento === "Aluguel + Venda" && (
                <div className="form-group">
                  <label>
                    Itens Vendidos <span style={{ color: "red" }}>*</span>
                  </label>
                  <CustomSelect
                    value={items.filter((i) => i.venda).map((i) => i.uid)}
                    onChange={(uids) => {
                      dispatchItems({ type: "setSold", uids });
                      if (uids.length > 0) {
                        setValidationErrors((prev) => {
                          const next = { ...prev };
                          delete next.itensVendidos;
                          return next;
                        });
                      }
                    }}
                    options={soldItemOptions(items)}
                    placeholder="Selecione os itens vendidos"
                    searchPlaceholder="Pesquisar itens..."
                    isMulti={true}
                    error={!!validationErrors.itensVendidos}
                  />
                  {validationErrors.itensVendidos && (
                    <div className="error-message">
                      {validationErrors.itensVendidos}
                    </div>
                  )}
                </div>
              )}
              {(isAdministrator || formData.isPartnership) && (
              <div className="os-step-wide">
                <PartnershipToggle
                  isAdmin={isAdministrator}
                  value={{ isPartnership: formData.isPartnership, partnershipType: formData.partnershipType }}
                  onChange={(v) => {
                    handleInputChange("isPartnership", v.isPartnership);
                    handleInputChange("partnershipType", v.partnershipType);
                    // R$ 0,00 may have been refused before the toggle was on.
                    if (v.isPartnership && validationErrors.total) {
                      setValidationErrors((prev) => {
                        const next = { ...prev };
                        delete next.total;
                        return next;
                      });
                    }
                  }}
                />
              </div>
              )}
              <div className="form-group">
                <label htmlFor="os-total">
                  Total {!formData.isPartnership && <span style={{ color: "red" }}>*</span>}
                </label>
                <input
                  id="os-total"
                  type="text"
                  inputMode="numeric"
                  value={
                    inputValues.total !== ""
                      ? formatCurrency(Number(inputValues.total))
                      : ""
                  }
                  onChange={(e) => handleInputChange("total", e.target.value)}
                  onBlur={() => handleInputBlur("total", inputValues.total)}
                  placeholder="Valor total"
                  className={validationErrors.total ? "error" : ""}
                />
                {validationErrors.total && (
                  <div className="error-message">{validationErrors.total}</div>
                )}
              </div>
              <fieldset className="os-step-wide os-sinal">
                <legend>Sinal</legend>
                <PaymentRows
                  rows={sinalRows}
                  onChange={changeSinalRows}
                  restante={null}
                  // The update refuses a new voucher entry (400): vouchers are
                  // redeemed through Pagamento or Retirada in the list.
                  allowVoucher={false}
                  clientId={selectedOrder?.client?.id ?? null}
                  clientName={capitalizeText(formData.nome || "")}
                  showErrors={Object.keys(validationErrors).some((k) => k.startsWith("sinal"))}
                />
                {otherPaid !== 0 && (
                  <p className="os-sinal-note">
                    Já recebido fora do sinal (pagamentos, retirada, voucher, estornos):{" "}
                    {formatCurrency(otherPaid)}.
                  </p>
                )}
                {validationErrors.sinal && (
                  <div className="error-message">{validationErrors.sinal}</div>
                )}
              </fieldset>
              <div className="form-group">
                <label>Restante</label>
                <input
                  type="text"
                  value={
                    inputValues.restante !== ""
                      ? formatCurrency(Number(inputValues.restante))
                      : ""
                  }
                  readOnly
                  placeholder="Valor restante"
                  style={{ cursor: "not-allowed" }}
                />
              </div>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  // The contract sheet is built from what the preview shows (typed data
  // included); never leaves the page, so the attendant can print again or
  // keep editing.
  const contractSheetProps = () => ({
    orderId: selectedOrder?.id,
    form: formData,
    items,
    payments: previewPayments,
    brandName: getBrandName,
    refusal,
    contract: contractForPrint,
  });

  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    try {
      await saveContractPdf(contractSheetProps());
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      Swal.fire({
        icon: "error",
        title: "Erro!",
        text: "Não foi possível gerar o PDF. Tente novamente.",
        timer: 3000,
        showConfirmButton: false,
      });
    } finally {
      setPrinting(false);
    }
  };

  // Its own flag (declared here, with the print code it belongs to) so
  // "Imprimir OS" keeps its label while the WhatsApp copy is generated.
  const [sharing, setSharing] = useState(false);
  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      await sendContractOnWhatsApp({
        sheetProps: contractSheetProps(),
        phone: formData.telefone,
        clientName: formData.nome,
      });
    } catch (error) {
      console.error("Erro ao gerar PDF para o WhatsApp:", error);
      Swal.fire({
        icon: "error",
        title: "Erro!",
        text: "Não foi possível gerar o PDF. Tente novamente.",
        timer: 3000,
        showConfirmButton: false,
      });
    } finally {
      setSharing(false);
    }
  };

  // Without a brand the printed list leaves the line out instead of
  // repeating "Marca: Não informada" on every piece.
  const getBrandName = (brandId) => {
    if (!brandId || !Array.isArray(brands)) return "";
    const brand = brands.find((b) => b.id.toString() === brandId.toString());
    return brand ? capitalizeText(brand.description) : "";
  };

  // Finalized, refused and cancelled orders: read-only for staff (the API
  // answers 403 to their saves); an admin may correct them (the backend saves
  // without changing the phase). The detail has no phase, so the list's counts.
  const isClosed = isOrderReadOnly(selectedOrder, location.state?.phase);
  const isReadOnly = isClosed && !isAdministrator;
  const contractForPrint = selectedOrder?.contrato || currentContract;
  const previewPayments = previewPaymentRows({
    sinalForms,
    paymentDetails: selectedOrder?.ordem_servico?.pagamento?.payment_details,
    readOnly: isReadOnly,
  });
  const refusal = selectedOrder?.data_recusa
    ? {
        reason: selectedOrder.justification_reason || "",
        justification: selectedOrder.justification_refusal || "",
      }
    : null;
  const headerTitle =
    showForm && selectedOrder?.id
      ? [`OS #${selectedOrder.id}`, capitalizeText(formData.nome || "")].filter(Boolean).join(" · ")
      : "Ordens de serviço";
  const nextStepLabel = steps[currentStep + 1]?.label;
  const stepIssues = Object.keys(validationErrors).length
    ? { [currentStep]: Object.keys(validationErrors).length }
    : {};
  const previewSummary = `Total ${formatCurrency(Number(formData.total) || 0)} · Restante ${formatCurrency(
    Number(formData.restante) || 0
  )}`;
  return (
    <>
      <Header nomeHeader={headerTitle} />
      {!showForm && id && !error ? (
        <div className="d-flex justify-content-center p-5">
          <div className="spinner-border" role="status" aria-label="Carregando ordem de serviço"></div>
        </div>
      ) : !showForm ? (
        <ServiceOrderList error={error} />
      ) : (
        <div className="ordem-servico-container">
          <div className="ordem-servico-header mb-3">
            <div className="ordem-servico-header-group">
              {jump.backToContract ? (
                <Button
                  text="Voltar ao contrato"
                  onClick={openContract}
                  variant="light"
                  className="action-btn1"
                  disabled={loading}
                  iconName="arrow-left"
                />
              ) : (
                <Button
                  text="Voltar à lista"
                  onClick={handleBackToList}
                  variant="light"
                  className="action-btn1"
                  disabled={loading}
                  iconName="arrow-left"
                />
              )}
            </div>
            <div className="ordem-servico-header-group">
              {!jump.backToContract && (
                <Button
                  text="Contrato"
                  onClick={openContract}
                  variant="light"
                  className="action-btn1"
                  disabled={loading}
                  iconName="file-earmark-text"
                />
              )}
              <Button
                text={printing ? "Gerando PDF..." : "Imprimir OS"}
                onClick={handlePrint}
                variant="light"
                className="action-btn1"
                disabled={printing}
                iconName="printer"
                aria-busy={printing}
              />
              <Button
                text={sharing ? "Gerando PDF..." : "Enviar no WhatsApp"}
                onClick={handleShare}
                variant="light"
                className="action-btn1"
                disabled={sharing}
                iconName="whatsapp"
                aria-busy={sharing}
              />
              {isAdministrator && orderPhase(selectedOrder) === "CANCELADA" && !jump.backToContract && (
                <Button
                  text="Desfazer cancelamento"
                  onClick={() => setUndoCancelOpen(true)}
                  variant="light"
                  className="action-btn1"
                  disabled={loading}
                  iconName="arrow-counterclockwise"
                />
              )}
            </div>
          </div>
          {undoCancelOpen && (
            <UndoCancelModal
              order={selectedOrder}
              onClose={() => setUndoCancelOpen(false)}
              onDone={() => loadOrderById(selectedOrder.id)}
            />
          )}

          {attendantPreselected && !isReadOnly && (
            <p className="os-attendant-note" role="status">
              Esta OS não tinha atendente: {capitalizeText(user?.person?.name || "você")} (você) fica como
              atendente ao salvar. Para trocar, use &quot;Atendente&quot; na lista de pendentes.
            </p>
          )}

          {isReadOnly && (
            <p className="os-readonly-banner" role="status">
              {selectedOrder?.data_cancelamento
                ? "OS cancelada"
                : selectedOrder?.data_recusa
                ? "OS recusada"
                : "OS finalizada"}{" "}
              — somente leitura. Só o administrador pode corrigir. Use &quot;Imprimir OS&quot; para a
              segunda via.
            </p>
          )}

          {isClosed && !isReadOnly && (
            <p className="os-readonly-banner" role="status">
              {selectedOrder?.data_cancelamento
                ? "OS cancelada"
                : selectedOrder?.data_recusa
                ? "OS recusada"
                : "OS finalizada"}
              : como administrador você pode corrigir os dados. Salvar não muda a fase.
            </p>
          )}

          <div
            className={`ordem-servico-content ${
              isReadOnly ? "ordem-servico-content--leitura" : "ordem-servico-content--com-form"
            }`}
          >
            {!isReadOnly && (
              <div className="form-section">
                <nav className="steps-navigation" aria-label="Etapas da OS">
                  <StepProgressBar
                    steps={steps}
                    currentStep={currentStep}
                    onStepClick={loading ? undefined : goToStep}
                    issues={stepIssues}
                  />
                </nav>

                <div className="form-content" ref={formContentRef} onKeyDown={handleFormKeyDown}>
                  {renderStepContent()}

                  <div className="form-actions">
                    {currentStep > 0 && (
                      <Button
                        text="Anterior"
                        onClick={prevStep}
                        variant="light"
                        className="action-btn1 form-actions-back"
                        disabled={loading}
                      />
                    )}
                    <small className="form-actions-hint">
                      ou pressione <kbd>Enter</kbd>
                    </small>
                    {jump.backToContract ? (
                      // Fixing one thing from the contract: save from any step,
                      // no walking to Pagamento.
                      <>
                        {currentStep < steps.length - 1 && (
                          <Button
                            text={`Próximo: ${nextStepLabel}`}
                            onClick={nextStep}
                            variant="light"
                            className="action-btn1 form-actions-draft"
                            disabled={loading}
                          />
                        )}
                        <Button
                          text={loading ? "Salvando..." : "Salvar e voltar ao contrato"}
                          onClick={handleSaveCorrection}
                          variant="primary"
                          className="action-btn1 form-actions-primary"
                          disabled={loading}
                        />
                      </>
                    ) : (
                      <>
                    {!isClosed && (
                      <Button
                        text={loading ? "Salvando..." : "Salvar rascunho"}
                        onClick={handleSaveDraft}
                        variant="light"
                        className="action-btn1 form-actions-draft"
                        disabled={loading}
                      />
                    )}
                    {currentStep < steps.length - 1 ? (
                      <Button
                        text={`Próximo: ${nextStepLabel}`}
                        onClick={nextStep}
                        variant="primary"
                        className="action-btn1 form-actions-primary"
                        disabled={loading}
                      />
                    ) : (
                      <Button
                        text={loading ? "Salvando..." : isClosed ? "Salvar alterações" : "Finalizar OS"}
                        onClick={handleFinalizeOS}
                        variant="primary"
                        className="action-btn1 form-actions-primary"
                        disabled={loading}
                      />
                    )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className={`preview-section ${previewOpen ? "is-open" : ""}`}>
              {!isReadOnly && (
                <button
                  type="button"
                  className="preview-toggle"
                  aria-expanded={previewOpen}
                  aria-controls="os-preview"
                  onClick={() => setPreviewOpen((open) => !open)}
                >
                  <span>{previewOpen ? "Ocultar resumo" : "Ver resumo"}</span>
                  <span className="preview-toggle-summary">{previewSummary}</span>
                </button>
              )}
              <OsPrintPreview
                orderId={selectedOrder?.id}
                form={formData}
                items={items}
                payments={previewPayments}
                brandName={getBrandName}
                refusal={refusal}
                contract={contractForPrint}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OrdemServico;
