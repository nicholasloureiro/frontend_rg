import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PhoneInput from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import Header from '../components/Header';
import Button from '../components/Button';
import InputDate from '../components/InputDate';
import CustomSelect from '../components/CustomSelect';
import CreateEventModal from '../components/CreateEventModal';
import { mascaraCPF, mascaraCEP, removerMascara } from '../utils/Mascaras';
import { cpfError } from '../utils/cpf';
import { triagemService } from '../services/triagemService';
import { getEmployees } from '../services/employeeService';
import { clientService } from '../services/clientService';
import EventPicker from '../components/osb/EventPicker';
import { useAuth } from '../hooks/useAuth';
import { apiErrorMessage } from '../utils/apiError';
import { mapClientLookup } from '../utils/clientLookup';
import { conflictFromError, cpfOwnerConflict, fillFromOwner } from '../utils/cpfOwner';
import CpfOwnerNotice from '../components/CpfOwnerNotice';
import { appSwal } from '../utils/swal';
import { capitalizeText } from '../utils/capitalizeText';
import '../styles/Triagem.css';

// Stale-while-revalidate cache for the attendant list, which rarely changes
// during a shift. Events are searched on the server instead: a cached,
// truncated list hid events created after the first load.
const CACHE_TTL_MS = 5 * 60 * 1000;
const cacheGet = (key) => {
    try {
        const raw = sessionStorage.getItem(key);
        if (!raw) return null;
        const { ts, value } = JSON.parse(raw);
        if (!ts || Date.now() - ts > CACHE_TTL_MS) return null;
        return value;
    } catch {
        return null;
    }
};
const cacheSet = (key, value) => {
    try {
        sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), value }));
    } catch {
        // sessionStorage may be disabled — silently fall back to no cache
    }
};

const EMPTY_FORM = {
    nomeCliente: '',
    telefone: '',
    cpf: '',
    isInfant: false,
    cep: '',
    rua: '',
    bairro: '',
    cidade: '',
    numero: '',
    complemento: '',
    email: '',
    atendenteResponsavel: '',
    origem: '',
    event_id: '',
    papelNoEvento: '',
    dataEvento: null,
    // Set by "Usar este cliente": id of the person who owns the typed CPF.
    clienteExistenteId: null
};

const Triagem = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const loggedPersonId = user?.person?.id;
    const loggedRole = user?.person?.person_type?.type;
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [formData, setFormData] = useState(EMPTY_FORM);

    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [cepLoading, setCepLoading] = useState(false);
    const [atendentes, setAtendentes] = useState([]);
    const [loadingAtendentes, setLoadingAtendentes] = useState(false);
    const [showCreateEventModal, setShowCreateEventModal] = useState(false);
    const [cpfValido, setCpfValido] = useState(true);
    const [emailValido, setEmailValido] = useState(true);
    const [buscandoCliente, setBuscandoCliente] = useState(false);
    // Another person already has the typed CPF ({id, name, message?}).
    const [cpfOwner, setCpfOwner] = useState(null);
    const [loadingOwner, setLoadingOwner] = useState(false);
    const cpfCheckRef = useRef(0);
    // What was typed before "Usar este cliente", restored by "Corrigir CPF".
    const typedClientRef = useRef(null);
    const ownerChosen = Boolean(cpfOwner) && formData.clienteExistenteId === cpfOwner.id;

    const cpfInputRef = useRef(null);

    // Cursor lands in CPF on every visit so staff starts typing immediately.
    useEffect(() => {
        cpfInputRef.current?.focus();
    }, []);

    // Função para carregar atendentes da API.
    // Stale-while-revalidate: paint cached value first (skip the loading state),
    // then refresh in the background.
    const carregarAtendentes = async () => {
        const cached = cacheGet('triagem.atendentes');
        if (cached) {
            setAtendentes(cached);
        } else {
            setLoadingAtendentes(true);
        }
        try {
            const funcionarios = await getEmployees();
            const listaFuncionarios = Array.isArray(funcionarios) ? funcionarios : [];
            const atendentesFiltrados = listaFuncionarios.filter(func =>
                (func.role === 'ATENDENTE' || func.role === 'ADMINISTRADOR') && func.active === true
            );
            setAtendentes(atendentesFiltrados);
            cacheSet('triagem.atendentes', atendentesFiltrados);
        } catch (error) {
            console.error('Erro ao carregar atendentes:', error);
        } finally {
            setLoadingAtendentes(false);
        }
    };

    // Função para abrir modal de criar evento
    const handleOpenCreateEventModal = () => {
        setShowCreateEventModal(true);
    };

    // Função para fechar modal de criar evento
    const handleCloseCreateEventModal = () => {
        setShowCreateEventModal(false);
    };

    const handleSelectEvent = (evento) => {
        setSelectedEvent(evento);
        handleInputChange('event_id', evento ? evento.id : '');
    };

    // A freshly created event is what the attendant wants on this triagem.
    const handleEventCreated = (created) => {
        const evento = created?.event || created;
        if (evento?.id) handleSelectEvent(evento);
    };

    React.useEffect(() => {
        carregarAtendentes();
    }, []);

    // The person filling the triagem is usually the attendant (OS-1): preselect
    // them when they are on the list, still editable.
    const isAttendantUser = loggedRole === 'ATENDENTE' || loggedRole === 'ADMINISTRADOR';
    useEffect(() => {
        if (!isAttendantUser || !loggedPersonId || formData.atendenteResponsavel) return;
        if (atendentes.some((a) => a.id === loggedPersonId)) {
            setFormData((prev) => (prev.atendenteResponsavel ? prev : { ...prev, atendenteResponsavel: loggedPersonId }));
        }
    }, [atendentes, isAttendantUser, loggedPersonId, formData.atendenteResponsavel]);

    // Opções para os selects
    const opcoesAtendentes = [
        { value: '', label: loadingAtendentes ? 'Carregando...' : 'Selecione um atendente' },
        ...atendentes.map(atendente => ({
            value: atendente.id,
            label: capitalizeText(atendente.name)
        }))
    ];

    const opcoesOrigem = [
        { value: '', label: 'Selecione a origem' },
        { value: 'cliente', label: 'Cliente' },
        { value: 'site', label: 'Site' },
        { value: 'instagram', label: 'Instagram' },        
        { value: 'facebook', label: 'Facebook' },
        { value: 'google', label: 'Google' },
        { value: 'indicacao', label: 'Indicação' },
        { value: 'lista', label: 'Lista' },
        { value: 'fachada', label: 'Fachada' },
        { value: 'outro', label: 'Outro' }
    ];

    const opcoesPapel = [
        { value: '', label: 'Selecione o papel' },
        { value: 'noivo', label: 'Noivo' },
        { value: 'padrinho', label: 'Padrinho' },
        { value: 'pais_noivos', label: 'Pais Noivos' },
        { value: 'pajem', label: 'Pajem' },
        { value: 'convidados', label: 'Convidados' },
        { value: 'formando', label: 'Formando' },
        { value: 'pais_formando', label: 'Pais Formando' },
        { value: 'principe', label: 'Príncipe' },
        { value: 'pais_debutante', label: 'Pais Debutante' },
        { value: 'uso_diario', label: 'Uso Diário' },
        { value: 'feminino', label: 'Feminino' },
        { value: 'fotos', label: 'Fotos' },
        { value: 'outro', label: 'Outros' }
    ];



    // Função para buscar CEP
    const buscarCEP = async (cep) => {
        const cepLimpo = removerMascara(cep);
        if (cepLimpo.length !== 8) return;

        setCepLoading(true);
        try {
            const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
            const data = await response.json();

            if (!data.erro) {
                setFormData(prev => ({
                    ...prev,
                    rua: data.logradouro || '',
                    bairro: data.bairro || '',
                    cidade: data.localidade || ''
                }));
            }
        } catch (error) {
            console.error('Erro ao buscar CEP:', error);
        } finally {
            setCepLoading(false);
        }
    };

    // Função para validar email
    const validarEmail = (email) => {
        if (!email.trim()) {
            return true; // Email vazio é válido (não obrigatório)
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };

    // Função para validar campos obrigatórios
    const validarCampos = () => {
        const novosErros = {};

        // Nome do cliente é obrigatório
        if (!formData.nomeCliente.trim()) {
            novosErros.nomeCliente = 'Nome do cliente é obrigatório';
        }

        // Origem é obrigatória
        if (!formData.origem.trim()) {
            novosErros.origem = 'Origem é obrigatória';
        }

        // Papel no evento é obrigatório
        if (!formData.papelNoEvento.trim()) {
            novosErros.papelNoEvento = 'Papel no evento é obrigatório';
        }

        // Validações opcionais (só validam se o campo estiver preenchido e não for criança)
        // cpfValido only flips at 11 digits, so a partial CPF used to pass here.
        if (!formData.isInfant && removerMascara(formData.cpf || '')) {
            const mensagemCpf = cpfError(formData.cpf);
            if (mensagemCpf) novosErros.cpf = mensagemCpf;
        }

        if (formData.email && !emailValido) {
            novosErros.email = 'Email inválido';
        }

        setErrors(novosErros);
        return Object.keys(novosErros).length === 0;
    };

    // Função para preparar dados para a API
    const prepararDadosParaAPI = () => {
        return {
            cliente_nome: formData.nomeCliente.toUpperCase(),
            telefone: formData.telefone ? formData.telefone.replace(/\D/g, '') : null,
            email: formData.email || null,
            is_infant: formData.isInfant,
            cpf: formData.isInfant ? null : (formData.cpf ? removerMascara(formData.cpf) : null),
            atendente_id: formData.atendenteResponsavel ? parseInt(formData.atendenteResponsavel) : null,
            origem: formData.origem ? formData.origem.toUpperCase() : null,
            event_id: formData.event_id ? parseInt(formData.event_id) : null,
            papel_evento: formData.papelNoEvento ? formData.papelNoEvento.toUpperCase() : null,
            // Without the explicit choice the server answers 409 for a CPF of
            // another person instead of attaching the OS to them.
            ...(formData.clienteExistenteId && !formData.isInfant
                ? { usar_cliente_existente: true, cliente_id: formData.clienteExistenteId }
                : {}),
            endereco: {
                cep: formData.cep ? removerMascara(formData.cep) : null,
                rua: formData.rua ? formData.rua.toUpperCase() : null,
                numero: formData.numero || null,
                complemento: formData.complemento ? formData.complemento.toUpperCase() : null,
                bairro: formData.bairro ? formData.bairro.toUpperCase() : null,
                cidade: formData.cidade ? formData.cidade.toUpperCase() : null
            }
        };
    };

    // Função para salvar formulário
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validarCampos()) {
            return;
        }

        setLoading(true);

        try {
            const dadosParaAPI = prepararDadosParaAPI();
            const response = await triagemService.criarTriagem(dadosParaAPI);
            const orderId = response?.order_id ?? response?.service_order?.id;
            const clientName = capitalizeText(formData.nomeCliente.toLowerCase());

            // Limpar formulário após sucesso
            setFormData(EMPTY_FORM);
            setSelectedEvent(null);
            setErrors({});
            clearCpfOwner();

            setLoading(false);
            // The new OS used to vanish into the list; offer it right away (OS-1).
            const result = await appSwal.fire({
                icon: 'success',
                title: orderId ? `Triagem salva — OS #${orderId}` : 'Triagem salva',
                text: orderId ? `A OS de ${clientName} foi criada como pendente.` : undefined,
                showCancelButton: Boolean(orderId),
                confirmButtonText: orderId ? `Abrir OS #${orderId}` : 'Nova triagem',
                cancelButtonText: 'Nova triagem',
            });
            if (orderId && result.isConfirmed) {
                navigate(`/ordens/${orderId}`);
                return;
            }
            cpfInputRef.current?.focus();

        } catch (error) {
            console.error('Erro ao salvar triagem:', error);
            // CPF of another person: the server's message stays next to the
            // field with the two choices; everything typed is kept.
            const conflict = conflictFromError(error);
            if (conflict) {
                setCpfOwner(conflict.person ? { ...conflict.person, message: conflict.message } : null);
                setFormData(prev => ({ ...prev, clienteExistenteId: null }));
                setErrors(prev => ({ ...prev, cpf: conflict.message }));
                cpfInputRef.current?.scrollIntoView?.({ block: 'center' });
                return;
            }
            appSwal.fire({
                icon: 'error',
                title: 'Não foi possível salvar a triagem',
                text: apiErrorMessage(error, 'Verifique a conexão e tente novamente. O que você digitou continua no formulário.'),
                confirmButtonText: 'Entendi',
            });
        } finally {
            setLoading(false);
        }
    };

    // Função para atualizar campos
    const handleInputChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));

        if (errors[field]) {
            setErrors(prev => ({
                ...prev,
                [field]: ''
            }));
        }

        // Resetar validação do CPF quando o campo for limpo
        if (field === 'cpf' && !value) {
            setCpfValido(true);
        }

        // Resetar validação do email quando o campo for limpo
        if (field === 'email' && !value) {
            setEmailValido(true);
        }

        // Quando marcar como criança, limpar CPF e resetar validação
        if (field === 'isInfant' && value === true) {
            clearCpfOwner();
            setFormData(prev => ({
                ...prev,
                cpf: '',
                isInfant: true
            }));
            setCpfValido(true);
            if (errors.cpf) {
                setErrors(prev => ({
                    ...prev,
                    cpf: ''
                }));
            }
            return;
        }
    };

    // A changed CPF (or the criança box) drops both the warning and the
    // choice: "Usar este cliente" was about one specific person.
    const clearCpfOwner = () => {
        cpfCheckRef.current += 1;
        typedClientRef.current = null;
        setCpfOwner(null);
        setFormData(prev => (prev.clienteExistenteId ? { ...prev, clienteExistenteId: null } : prev));
    };

    // Filling the form from whoever owned the CPF kept the typed name on
    // screen while the server attached the OS to that person. Now nothing is
    // filled until the attendant picks "Usar este cliente". Non-blocking: the
    // fields stay editable during the check.
    const verificarDonoDoCPF = async (cpf) => {
        const check = ++cpfCheckRef.current;
        setBuscandoCliente(true);
        try {
            const validation = await clientService.validarCPF(cpf);
            if (check !== cpfCheckRef.current) return;
            setCpfOwner(cpfOwnerConflict(validation, null));
        } catch (error) {
            // The check is a courtesy: the save still gets the server's 409.
            console.error('Erro ao verificar o CPF:', error);
        } finally {
            if (check === cpfCheckRef.current) setBuscandoCliente(false);
        }
    };

    const handleUseOwner = async () => {
        if (!cpfOwner) return;
        setLoadingOwner(true);
        try {
            const found = mapClientLookup(await clientService.buscarPorCPF(removerMascara(formData.cpf)));
            const owner = found ? { ...found, cep: found.cep ? mascaraCEP(found.cep) : '' } : { nome: cpfOwner.name };
            typedClientRef.current = { ...formData };
            setFormData(prev => ({
                ...fillFromOwner(prev, owner, { nameKey: 'nomeCliente' }),
                clienteExistenteId: cpfOwner.id,
            }));
            setErrors(prev => ({ ...prev, cpf: '', nomeCliente: '' }));
        } catch (error) {
            console.error('Erro ao carregar o cadastro do cliente:', error);
            appSwal.fire({
                icon: 'error',
                title: 'Não foi possível carregar o cadastro',
                text: apiErrorMessage(error, 'Confira a conexão e clique em “Usar este cliente” de novo.'),
                confirmButtonText: 'Entendi',
            });
        } finally {
            setLoadingOwner(false);
        }
    };

    const handleFixCpf = () => {
        const typed = typedClientRef.current;
        if (typed && ownerChosen) {
            const keys = ['nomeCliente', 'telefone', 'email', 'cep', 'rua', 'numero', 'bairro', 'cidade', 'complemento'];
            setFormData(prev => {
                const next = { ...prev };
                keys.forEach((key) => { next[key] = typed[key]; });
                return next;
            });
        }
        clearCpfOwner();
        setErrors(prev => ({ ...prev, cpf: '' }));
        const input = cpfInputRef.current;
        if (input) {
            input.focus();
            input.select();
        }
    };

    // Função para aplicar máscara de CPF e validar
    const handleCPFChange = (e) => {
        // Se for criança, não processar CPF
        if (formData.isInfant) return;

        const value = e.target.value;
        const maskedValue = mascaraCPF(value);
        if (removerMascara(maskedValue) !== removerMascara(formData.cpf || '')) clearCpfOwner();
        handleInputChange('cpf', maskedValue);

        // Validar CPF se tiver 11 dígitos
        const cpfLimpo = removerMascara(maskedValue);
        if (cpfLimpo.length === 11) {
            const ehValido = cpfError(cpfLimpo) === null;
            setCpfValido(ehValido);

            // Se o CPF for válido, ver se já é de alguém
            if (ehValido) {
                verificarDonoDoCPF(cpfLimpo);
            }
        } else {
            setCpfValido(true); // Reset quando não tem 11 dígitos
        }
    };

    // Função para lidar com mudança do email e validação
    const handleEmailChange = (e) => {
        const value = e.target.value;
        handleInputChange('email', value);
    };

    // Função para validar email no onBlur
    const handleEmailBlur = (e) => {
        const email = e.target.value;
        const ehValido = validarEmail(email);
        setEmailValido(ehValido);
    };

    // Função para aplicar máscara de CEP
    const handleCEPChange = (e) => {
        const value = e.target.value;
        const maskedValue = mascaraCEP(value);
        handleInputChange('cep', maskedValue);

        if (removerMascara(value).length === 8) {
            buscarCEP(maskedValue);
        }
    };

    // Componente para renderizar campo de input
    const renderInput = (id, label, type = 'text', placeholder = '', required = false, maxLength = null, { readOnly = false, hint = '', describedBy } = {}) => (
        <div className="form-group">
            <label htmlFor={id} className="form-label">
                {label} {required && '*'}
            </label>
            <input
                type={type}
                id={id}
                className={`form-input ${errors[id] ? 'error' : ''}`}
                value={formData[id]}
                onChange={(e) => handleInputChange(id, e.target.value)}
                placeholder={placeholder}
                maxLength={maxLength}
                autoComplete="off"
                readOnly={readOnly}
                aria-describedby={describedBy}
            />
            {hint && <small className="cpf-owner-hint">{hint}</small>}
            {errors[id] && (
                <span className="error-message">{errors[id]}</span>
            )}
        </div>
    );

    return (
        <div className="triagem-container">
            <Header nomeHeader="Triagem" />

            <div className="triagem-content">
                <div className="triagem-card">

                    <form onSubmit={handleSubmit} className="triagem-form">
                        <div
                            className="triagem-fast-path-hint"
                            style={{
                                background: 'linear-gradient(90deg, rgba(203, 161, 53, 0.12), rgba(203, 161, 53, 0.04))',
                                border: '1px solid rgba(203, 161, 53, 0.35)',
                                borderRadius: '8px',
                                padding: '10px 14px',
                                marginBottom: '16px',
                                fontSize: '13px',
                                color: 'var(--color-text)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                flexWrap: 'wrap',
                            }}
                        >
                            <i className="bi bi-lightning-charge-fill" style={{ color: 'var(--color-accent)', fontSize: '16px' }}></i>
                            <span>
                                <strong>Comece pelo CPF</strong> — se o CPF já tiver cadastro, você escolhe usar esse cliente ou corrigir o CPF.
                            </span>
                            <span style={{ marginLeft: 'auto', color: '#52525b', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <kbd
                                    style={{
                                        padding: '3px 8px',
                                        background: '#ffffff',
                                        border: '1px solid #a1a1aa',
                                        borderBottomWidth: '2px',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                        fontWeight: 600,
                                        color: '#18181b',
                                        lineHeight: 1,
                                        boxShadow: '0 1px 0 rgba(0,0,0,0.04)',
                                    }}
                                >
                                    Tab
                                </kbd>
                                avança ·
                                <kbd
                                    style={{
                                        padding: '3px 8px',
                                        background: '#ffffff',
                                        border: '1px solid #a1a1aa',
                                        borderBottomWidth: '2px',
                                        borderRadius: '4px',
                                        fontSize: '12px',
                                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                        fontWeight: 600,
                                        color: '#18181b',
                                        lineHeight: 1,
                                        boxShadow: '0 1px 0 rgba(0,0,0,0.04)',
                                    }}
                                >
                                    Enter
                                </kbd>
                                salva
                            </span>
                        </div>

                        {/* Seção: Dados do Cliente */}
                        <div className="form-section">
                            <h3 className="section-title mb-3">Dados do Cliente</h3>

                            {/* Primeira linha: CPF, Nome do Cliente, Telefone */}
                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="cpf" className="form-label">
                                        CPF
                                    </label>
                                    <div className="cpf-container">
                                        <input
                                            ref={cpfInputRef}
                                            type="text"
                                            id="cpf"
                                            className={`form-input ${errors.cpf ? 'error' : ''}`}
                                            value={formData.isInfant ? '' : formData.cpf}
                                            onChange={handleCPFChange}
                                            placeholder={formData.isInfant ? 'Criança (sem CPF)' : '000.000.000-00'}
                                            autoComplete="off"
                                            maxLength="14"
                                            disabled={formData.isInfant}
                                            autoFocus
                                        />
                                        {buscandoCliente && (
                                            <div className="cpf-loading" title="Verificando CPF...">
                                                <i className="bi bi-arrow-clockwise"></i>
                                            </div>
                                        )}
                                    </div>
                                    {buscandoCliente && (
                                        <small style={{ color: 'var(--color-accent)', fontSize: '11px' }}>
                                            Verificando CPF... pode continuar digitando
                                        </small>
                                    )}
                                    {errors.cpf && !(cpfOwner && !ownerChosen) && (
                                        <span className="error-message">{errors.cpf}</span>
                                    )}
                                    {cpfOwner && !formData.isInfant && (
                                        <div id="triagem-cpf-owner">
                                            <CpfOwnerNotice
                                                owner={cpfOwner}
                                                chosen={ownerChosen}
                                                message={errors.cpf || cpfOwner.message || ''}
                                                subject="A triagem"
                                                onUse={handleUseOwner}
                                                onFix={handleFixCpf}
                                                busy={loadingOwner}
                                            />
                                        </div>
                                    )}
                                    {formData.cpf && !cpfValido && !formData.isInfant && !errors.cpf && (
                                        <small className="error-message">CPF inválido</small>
                                    )}
                                    <div className="infant-checkbox" style={{ marginTop: '8px' }}>
                                        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                                            <input
                                                type="checkbox"
                                                checked={formData.isInfant}
                                                onChange={(e) => handleInputChange('isInfant', e.target.checked)}
                                                style={{ cursor: 'pointer' }}
                                            />
                                            Cliente é criança (sem CPF)
                                        </label>
                                    </div>
                                </div>

                                {/* The server keeps the chosen record's name, so the field is locked
                                    instead of silently dropping an edit. */}
                                {renderInput('nomeCliente', 'Nome do Cliente', 'text', 'Digite o nome completo', true, null, ownerChosen
                                    ? { readOnly: true, hint: 'Nome do cadastro existente. Para mudar, use a tela Clientes.', describedBy: 'triagem-cpf-owner' }
                                    : {})}

                                <div className="form-group">
                                    <label htmlFor="telefone" className="form-label">
                                        Telefone
                                    </label>
                                    <PhoneInput
                                        international
                                        defaultCountry="BR"
                                        value={formData.telefone}
                                        onChange={(value) => handleInputChange('telefone', value)}
                                        className={`phone-input ${errors.telefone ? 'error' : ''}`}
                                        placeholder="Digite o telefone"
                                    />
                                    {errors.telefone && (
                                        <span className="error-message">{errors.telefone}</span>
                                    )}
                                </div>
                            </div>

                            {/* Segunda linha: Email, CEP, Logradouro, Número */}
                            <div className="form-row form-row-four-fields">
                                <div className="form-group">
                                    <label htmlFor="email" className="form-label">
                                        E-mail
                                    </label>
                                    <input
                                        type="email"
                                        id="email"
                                        className={`form-input ${errors.email ? 'error' : ''}`}
                                        value={formData.email}
                                        onChange={handleEmailChange}
                                        onBlur={handleEmailBlur}
                                        placeholder="Digite o e-mail"
                                        autoComplete="off"
                                    />
                                    {errors.email && (
                                        <span className="error-message">{errors.email}</span>
                                    )}
                                    {formData.email && !emailValido && (
                                        <small className="error-message">Email inválido</small>
                                    )}
                                </div>

                                <div className="form-group cep-field">
                                    <label htmlFor="cep" className="form-label">
                                        CEP
                                    </label>
                                    <div className="cep-container">
                                        <input
                                            type="text"
                                            id="cep"
                                            className="form-input"
                                            value={formData.cep}
                                            onChange={handleCEPChange}
                                            autoComplete="off"
                                            placeholder="00000-000"
                                            maxLength="9"
                                        />
                                        {cepLoading && (
                                            <div className="cep-loading">
                                                <i className="bi bi-arrow-clockwise"></i>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {renderInput('rua', 'Logradouro', 'text', '')}

                                <div className="form-group numero-field">
                                    <label htmlFor="numero" className="form-label">
                                        Número
                                    </label>
                                    <input
                                        type="text"
                                        id="numero"
                                        className={`form-input ${errors.numero ? 'error' : ''}`}
                                        value={formData.numero}
                                        onChange={(e) => handleInputChange('numero', e.target.value)}
                                        placeholder=""
                                        autoComplete="off"
                                    />
                                    {errors.numero && (
                                        <span className="error-message">{errors.numero}</span>
                                    )}
                                </div>
                            </div>

                            {/* Quarta linha: Complemento, Bairro, Cidade */}
                            <div className="form-row">
                                {renderInput('complemento', 'Complemento', 'text', '')}
                                {renderInput('bairro', 'Bairro', 'text', '')}
                                {renderInput('cidade', 'Cidade', 'text', '')}
                            </div>
                        </div>

                        {/* Seção: Informações do Evento */}
                        <div className="form-section mb-0">
                            <h3 className="section-title mb-3">Informações do Evento</h3>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="atendenteResponsavel" className="form-label">
                                        Atendente Responsável
                                    </label>
                                    <CustomSelect
                                        options={opcoesAtendentes}
                                        value={formData.atendenteResponsavel}
                                        onChange={(value) => handleInputChange('atendenteResponsavel', value)}
                                        placeholder="Selecione um atendente"
                                        disabled={loadingAtendentes}
                                        error={errors.atendenteResponsavel}
                                    />
                                    {errors.atendenteResponsavel && (
                                        <span className="error-message">{errors.atendenteResponsavel}</span>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label htmlFor="origem" className="form-label">
                                        Origem *
                                    </label>
                                    <CustomSelect
                                        options={opcoesOrigem}
                                        value={formData.origem}
                                        onChange={(value) => handleInputChange('origem', value)}
                                        placeholder="Selecione a origem"
                                        disabled={false}
                                        error={errors.origem}
                                    />
                                    {errors.origem && (
                                        <span className="error-message">{errors.origem}</span>
                                    )}
                                </div>
                            </div>

                            <div className="form-row">
                                <div className="form-group">
                                    <label htmlFor="event_id" className="form-label">
                                        Evento
                                    </label>
                                    {/* A new triagem is for an upcoming event: no finalized toggle. */}
                                    <EventPicker
                                        inputId="event_id"
                                        label={null}
                                        value={selectedEvent}
                                        onChange={handleSelectEvent}
                                        invalid={Boolean(errors.event_id)}
                                        allowFinalized={false}
                                        clearLabel="Remover evento"
                                    />
                                    {errors.event_id && (
                                        <span className="error-message">{errors.event_id}</span>
                                    )}
                                    <button
                                        type="button"
                                        className="create-event-link"
                                        onClick={handleOpenCreateEventModal}
                                        style={{
                                            color: 'var(--color-accent)',
                                            cursor: 'pointer',
                                            textDecoration: 'underline',
                                            fontSize: '13px',
                                            marginLeft: 'auto',
                                            display: 'block',
                                            background: 'none',
                                            border: 'none',
                                            padding: '6px 0',
                                            minHeight: '36px'
                                        }}
                                    >
                                        Criar novo evento
                                    </button>
                                </div>
                                <div className="form-group">
                                    <label htmlFor="papelNoEvento" className="form-label">
                                        Papel no Evento *
                                    </label>
                                    <CustomSelect
                                        options={opcoesPapel}
                                        value={formData.papelNoEvento}
                                        onChange={(value) => handleInputChange('papelNoEvento', value)}
                                        placeholder="Selecione o papel"
                                        disabled={false}
                                        error={errors.papelNoEvento}
                                    />
                                    {errors.papelNoEvento && (
                                        <span className="error-message">{errors.papelNoEvento}</span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <Button
                            text={loading ? "Salvando..." : "Salvar triagem"}
                            type="submit"
                            variant="primary"
                            disabled={loading}
                            iconName={loading ? "arrow-clockwise" : "check-circle"}
                            className="save-button"
                            style={{ width: 'fit-content', marginLeft: 'auto' }}
                        />

                    </form>
                </div>
            </div>

            {/* Modal para criar evento */}
            <CreateEventModal
                show={showCreateEventModal}
                onClose={handleCloseCreateEventModal}
                onEventCreated={handleEventCreated}
            />
        </div>
    );
};

export default Triagem;

