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
import { generateOsPdf } from "../utils/osPdf";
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
import { mapClientLookup, fillEmptyFields } from "../utils/clientLookup";
import { apiErrorMessage, isCpfErrorMessage } from "../utils/apiError";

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
  const [printing, setPrinting] = useState(false);
  const [attendantPreselected, setAttendantPreselected] = useState(false);
  // Below 1200px the preview sits under the form, collapsed behind "Ver resumo".
  const [previewOpen, setPreviewOpen] = useState(false);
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

  // Lista simples de formas de pagamento do sinal (UI: valor + forma)
  const [sinalForms, setSinalForms] = useState([
    { amount: "", forma_pagamento: "" },
  ]);
  const sinalAmountRefs = useRef([]);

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

      try {
        const found = mapClientLookup(await clientService.buscarPorCPF(cpf));
        if (!found) return;
        const { filled } = fillEmptyFields(inputValues, found);
        if (filled.length === 0) return;
        setInputValues((prev) => fillEmptyFields(prev, found).next);
        setFormData((prev) => fillEmptyFields(prev, found).next);
        Swal.fire({
          icon: "success",
          title: "Cliente encontrado",
          text: `${filled.length} campo(s) preenchido(s) automaticamente`,
          toast: true,
          position: "top-end",
          showConfirmButton: false,
          timer: 2000,
        });
      } catch (error) {
        // 404 just means a new client; other failures must not block typing.
        if (error?.response?.status !== 404) {
          console.error("Erro ao buscar cliente por CPF:", error);
        }
      }
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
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

    // Clear date fields when switching to Venda
    if (field === "tipoPagamento" && value === "Venda") {
      handleInputChange("dataEvento", "");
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

  // Helpers para Sinal (simples: lista de pares valor+forma)
  const parseCurrencyValue = (rawStr) => {
    if (rawStr == null) return 0;
    const num = parseFloat(String(rawStr).replace(",", ".")) || 0;
    return num;
  };

  const computeSinalTotal = (forms) => {
    if (!forms || forms.length === 0) return 0;
    return forms.reduce(
      (sum, f) => sum + (parseCurrencyValue(f.amount) || 0),
      0
    );
  };

  // Atualiza restante e sincroniza formData.sinal
  useEffect(() => {
    const total = parseFloat(inputValues.total) || 0;
    const sinalTotal = computeSinalTotal(sinalForms);
    const restante = total - sinalTotal;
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
  }, [sinalForms, inputValues.total]);

  // Toggle: se houver apenas 1 forma, adiciona segunda; se já houver 2, remove a segunda
  const toggleSecondSinalForm = () => {
    setSinalForms((prev) => {
      const copy = [...prev];
      if (copy.length < 2) {
        const newArr = [...copy, { amount: "", forma_pagamento: "" }];
        // foco automático no novo input de valor após render
        setTimeout(() => {
          const idx = newArr.length - 1;
          const el = sinalAmountRefs.current[idx];
          if (el && typeof el.focus === "function") el.focus();
        }, 50);
        return newArr;
      } else {
        // manter apenas a primeira
        return [copy[0]];
      }
    });
  };

  const updateSinalForm = (index, field, value) => {
    setSinalForms((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
    // limpar erro específico da forma de pagamento quando o usuário preencher valor ou escolher forma
    if (field === "forma_pagamento" && value) {
      setValidationErrors((prev) => {
        if (!prev) return prev;
        const copy = { ...prev };
        delete copy[`sinalForma_${index}`];
        return copy;
      });
    }
    if (field === "amount") {
      // se zerou ou alterou, remover erro da forma (será revalidado no submit)
      setValidationErrors((prev) => {
        if (!prev) return prev;
        const copy = { ...prev };
        delete copy[`sinalForma_${index}`];
        return copy;
      });
    }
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
    const attendant = preselectAttendant(order.ordem_servico?.employee_id, user);
    const mappedData = { ...orderToForm(order), employeeId: attendant.employeeId };
    setAttendantPreselected(attendant.preselected);
    storedSinalRef.current = Array.isArray(mappedData.sinalForms) ? mappedData.sinalForms : null;
    dispatchItems({ type: "hydrate", items: orderToItems(order) });

    setFormData(mappedData);
    setInputValues(mappedData);
    // sincronizar sinalForms com dados mapeados
    if (mappedData.sinalForms && Array.isArray(mappedData.sinalForms)) {
      setSinalForms(mappedData.sinalForms);
    } else {
      setSinalForms([
        {
          amount: mappedData.sinal || "",
          forma_pagamento: mappedData.formaPagamento || "",
        },
      ]);
    }
    setCurrentStep(0);
    setShowForm(true);
  };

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
  const showSaveError = (error, fallback) => {
    const message = apiErrorMessage(error);
    if (isCpfErrorMessage(message)) {
      setValidationErrors({ cpf: message });
      setCurrentStep(0);
    }
    Swal.fire({
      icon: "error",
      title: "Erro!",
      text: message || fallback,
      ...(message
        ? { confirmButtonText: "OK", confirmButtonColor: "#d33" }
        : { timer: 3000, showConfirmButton: false }),
    });
  };

  // Função para finalizar a OS
  const handleFinalizeOS = async () => {
    // New OS only come from Triagem, so this screen always edits an existing one.
    if (!selectedOrder || submittingRef.current) return;
    const errors = validateFields();
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const payload = buildOsPayload({
        form: formData,
        items,
        sinalForms,
        keepStoredSinal: sameSinal(storedSinalRef.current, sinalForms),
      });
      await serviceOrderService.updateServiceOrder(selectedOrder.id, payload);
      storedSinalRef.current = sinalForms;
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
        "Não foi possível salvar a ordem de serviço. Verifique sua conexão e tente novamente."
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
    try {
      const payload = buildOsPayload({
        form: formData,
        items,
        sinalForms,
        draft: true,
        keepStoredSinal: sameSinal(storedSinalRef.current, sinalForms),
      });
      await serviceOrderService.updateServiceOrder(selectedOrder.id, payload, true);
      storedSinalRef.current = sinalForms;
      Swal.fire({
        icon: "success",
        title: "Rascunho salvo!",
        text: "Os dados foram salvos sem alterar a fase da OS.",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Erro ao salvar rascunho:", error);
      showSaveError(error, "Não foi possível salvar o rascunho.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const validateFields = () =>
    validateOsStep(currentStep, inputValues, { items, sinalForms });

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
    } else if (!selectedOrder?.data_finalizado && !selectedOrder?.data_recusa) {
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
                />
                {validationErrors.nome && (
                  <div className="error-message">{validationErrors.nome}</div>
                )}
              </div>
              <div className="form-group">
                <label>
                  Telefone <span style={{ color: "red" }}>*</span>
                </label>
                <PhoneInput
                  international
                  defaultCountry="BR"
                  value={inputValues.telefone}
                  // PhoneInput reports a cleared field as undefined; the
                  // validators call .trim() on it.
                  onChange={(value) => handleInputChange("telefone", value || "")}
                  onBlur={() =>
                    handleInputBlur("telefone", inputValues.telefone || "")
                  }
                  placeholder="Digite o telefone"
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
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={14}
                  value={inputValues.isInfant ? "" : mascaraCPF(inputValues.cpf)}
                  onChange={(e) =>
                    handleInputChange("cpf", sanitizeCpfInput(e.target.value))
                  }
                  onBlur={(e) => handleInputBlur("cpf", e.target.value)}
                  placeholder={inputValues.isInfant ? "Criança (sem CPF)" : "000.000.000-00"}
                  className={validationErrors.cpf ? "error" : ""}
                  disabled={inputValues.isInfant}
                />
                {validationErrors.cpf && (
                  <div className="error-message">{validationErrors.cpf}</div>
                )}
                <div className="infant-checkbox" style={{ marginTop: "8px" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "12px", color: "var(--color-text-secondary)" }}>
                    <input
                      type="checkbox"
                      checked={inputValues.isInfant}
                      onChange={(e) => {
                        const isChecked = e.target.checked;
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
              {!isVenda && (
                <div className="form-group">
                  <label>
                    Data do Evento <span style={{ color: "red" }}>*</span>
                  </label>
                  <InputDate
                    selectedDate={
                      inputValues.dataEvento
                        ? new Date(inputValues.dataEvento + "T00:00:00")
                        : null
                    }
                    onDateChange={(date) => {
                      const isoDate = date
                        ? date.toISOString().split("T")[0]
                        : "";
                      handleInputChange("dataEvento", isoDate);
                      handleInputBlur("dataEvento", isoDate);

                      // Preencher dataDevolucao automaticamente se estiver vazia
                      if (!inputValues.dataDevolucao && date) {
                        const devolucao = addBusinessDays(date, 2);
                        const devolucaoIso = devolucao
                          .toISOString()
                          .split("T")[0];
                        handleInputChange("dataDevolucao", devolucaoIso);
                        handleInputBlur("dataDevolucao", devolucaoIso);
                      }
                    }}
                    placeholderText="Selecione a data do evento"
                    className={validationErrors.dataEvento ? "error" : ""}
                  />
                  {validationErrors.dataEvento && (
                    <div className="error-message">
                      {validationErrors.dataEvento}
                    </div>
                  )}
                </div>
              )}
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
              {isAdministrator && (
                <div className="form-group" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", margin: 0 }}>
                    <input
                      type="checkbox"
                      checked={formData.isPartnership}
                      onChange={(e) => {
                        handleInputChange("isPartnership", e.target.checked);
                        handleInputBlur("isPartnership", e.target.checked);
                        if (!e.target.checked) {
                          handleInputChange("partnershipType", "");
                          handleInputBlur("partnershipType", "");
                        }
                      }}
                    />
                    Parceria
                  </label>
                  {formData.isPartnership && (
                    <select
                      value={formData.partnershipType}
                      onChange={(e) => {
                        handleInputChange("partnershipType", e.target.value);
                        handleInputBlur("partnershipType", e.target.value);
                      }}
                      className="form-control"
                      style={{ width: 150 }}
                    >
                      <option value="">Tipo</option>
                      <option value="PARCERIA">Parceria</option>
                      <option value="VOUCHER">Voucher</option>
                      <option value="LINK">Link</option>
                    </select>
                  )}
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
              <div className="form-group">
                {(sinalForms || []).map((f, idx) => (
                  <React.Fragment key={idx}>
                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        alignItems: "center",
                      }}
                    >
                      <div style={{ width: "50%" }}>
                        <label>Valor do Sinal</label>
                        <input
                          ref={(el) => (sinalAmountRefs.current[idx] = el)}
                          type="text"
                          value={
                            f.amount !== ""
                              ? formatCurrency(Number(f.amount))
                              : ""
                          }
                          onChange={(e) => {
                            let raw = e.target.value.replace(/[^\d]/g, "");
                            if (raw === "") raw = "0";
                            const valor = (Number(raw) / 100).toFixed(2);
                            updateSinalForm(idx, "amount", valor);
                          }}
                          placeholder="Valor"
                          style={{ flex: 1 }}
                        />
                      </div>
                      <div style={{ width: "50%" }}>
                        <label>Forma de Pagamento</label>
                        <CustomSelect
                          value={f.forma_pagamento || ""}
                          onChange={(v) =>
                            updateSinalForm(idx, "forma_pagamento", v)
                          }
                          options={[
                            { value: "", label: "Forma Pgt." },
                            { value: "credito", label: "Crédito" },
                            { value: "debito", label: "Débito" },
                            { value: "pix", label: "PIX" },
                            { value: "dinheiro", label: "Dinheiro" },
                            { value: "voucher", label: "Voucher" },
                          ]}
                          placeholder="Selecione"
                          error={!!validationErrors[`sinalForma_${idx}`]}
                        />
                      </div>
                    </div>
                    {validationErrors[`sinalForma_${idx}`] && (
                      <div className="error-message">
                        {validationErrors[`sinalForma_${idx}`]}
                      </div>
                    )}
                  </React.Fragment>
                ))}

                <div
                  style={{
                    display: "flex",
                    width: "100%",
                    justifyContent: "flex-end",
                  }}
                >
                  <small
                    style={{
                      cursor: "pointer",
                      color: "var(--color-accent)",
                      display: "inline-block",
                      marginBottom: "8px",
                      fontSize: "12px",
                    }}
                    onClick={toggleSecondSinalForm}
                  >
                    {(sinalForms || []).length < 2
                      ? "Combinar forma de pagamento"
                      : "Remover meio de pagamento"}
                  </small>
                </div>
                {validationErrors.sinal && (
                  <div className="error-message" style={{ marginTop: "8px" }}>
                    {validationErrors.sinal}
                  </div>
                )}
              </div>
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

  // Prints whatever the preview shows; never leaves the page, so the
  // attendant can print again or keep editing.
  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);
    try {
      await generateOsPdf(document.getElementById("os-preview"), {
        orderId: selectedOrder?.id,
      });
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

  // Without a brand the printed list leaves the line out instead of
  // repeating "Marca: Não informada" on every piece.
  const getBrandName = (brandId) => {
    if (!brandId || !Array.isArray(brands)) return "";
    const brand = brands.find((b) => b.id.toString() === brandId.toString());
    return brand ? capitalizeText(brand.description) : "";
  };

  const isReadOnly = isOrderReadOnly(selectedOrder);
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
            <Button
              text="Voltar à lista"
              onClick={handleBackToList}
              variant="light"
              className="action-btn1"
              disabled={loading}
              iconName="arrow-left"
            />
            <Button
              text={printing ? "Gerando PDF..." : "Imprimir OS"}
              onClick={handlePrint}
              variant="light"
              className="action-btn1"
              disabled={printing}
              iconName="printer"
              aria-busy={printing}
            />
          </div>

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
              — somente leitura.
              Use &quot;Imprimir OS&quot; para a segunda via.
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
                    <Button
                      text={loading ? "Salvando..." : "Salvar rascunho"}
                      onClick={handleSaveDraft}
                      variant="light"
                      className="action-btn1 form-actions-draft"
                      disabled={loading}
                    />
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
                        text={loading ? "Salvando..." : "Finalizar OS"}
                        onClick={handleFinalizeOS}
                        variant="primary"
                        className="action-btn1 form-actions-primary"
                        disabled={loading}
                      />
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
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default OrdemServico;
