import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { mascaraCPF, removerMascara, formatarTelefoneParaExibicao } from '../utils/Mascaras';
import { capitalizeText } from '../utils/capitalizeText';
import PhoneInput from 'react-phone-number-input';
import ptBR from 'react-phone-number-input/locale/pt-BR';
import Swal from 'sweetalert2';
import { Pagination } from '@mui/material';
import '../styles/Clientes.css';
import Header from '../components/Header';
import Button from '../components/Button';
import { clientService } from '../services/clientService';
import { useAuth } from '../hooks/useAuth';
import { apiErrorMessage } from '../utils/apiError';
import { appSwal, confirmDestructive } from '../utils/swal';

const Clientes = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdministrator = user?.person?.person_type?.type === 'ADMINISTRADOR';
  const [clientes, setClientes] = useState([]);
  const [formData, setFormData] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
    cep: '',
    rua: '',
    numero: '',
    bairro: '',
    complemento: '',
    cidade: ''
  });
  const [editingId, setEditingId] = useState(null);
  // Digits of the CPF the client had when the edit opened ('' when none), so
  // only a real change calls update-cpf.
  const [originalCpf, setOriginalCpf] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingClientes, setIsLoadingClientes] = useState(true);
  const [isLoadingCep, setIsLoadingCep] = useState(false);
  const [error, setError] = useState(null);
  
  // Estados de paginação
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const pageSize = 50;

  const [hasLoadedClientes, setHasLoadedClientes] = useState(false);
  const abortRef = useRef(null);

  const loadClientes = async (page = 1, search = '') => {
    // Abort the previous search so a slow "jo" answer never overwrites "joão".
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoadingClientes(true);
    setError(null);
    try {
      const params = {
        page,
        page_size: pageSize,
      };
      if (search.trim()) {
        params.search = search.trim();
      }
      
      const data = await clientService.listarTodos(params, { signal: controller.signal });
      
      // Verifica se a resposta é paginada
      if (data && typeof data === 'object' && Array.isArray(data.clients)) {
        setClientes(data.clients);
        setCurrentPage(data.page || page);
        setTotalPages(data.total_pages || 1);
      } else {
        // Compatibilidade: se retornou array simples
        setClientes(Array.isArray(data) ? data : []);
        setCurrentPage(1);
        setTotalPages(1);
      }
      setHasLoadedClientes(true);
    } catch (error) {
      if (error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') return;
      console.error('Erro ao carregar clientes:', error);
      setError('Não foi possível carregar a lista de clientes. Tente novamente.');
    } finally {
      if (abortRef.current === controller) setIsLoadingClientes(false);
    }
  };

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let formattedValue = value;

    // Aplicar máscaras conforme o campo
    if (name === 'cpf') {
      formattedValue = mascaraCPF(value);
    }

    setFormData(prev => ({
      ...prev,
      [name]: formattedValue
    }));
  };

  const handlePhoneChange = (value) => {
    setFormData(prev => ({
      ...prev,
      telefone: value,
    }));
  };

  // Função para formatar CEP
  const formatCep = (value) => {
    const cep = value.replace(/\D/g, '');
    return cep.replace(/(\d{5})(\d{3})/, '$1-$2');
  };

  // Função para lidar com mudança no CEP
  const handleCepChange = async (e) => {
    const formattedCep = formatCep(e.target.value);
    setFormData(prev => ({
      ...prev,
      cep: formattedCep
    }));

    // Busca automática quando o CEP tem 8 dígitos
    const cep = e.target.value.replace(/\D/g, '');
    
    if (cep.length === 8) {
      setIsLoadingCep(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const data = await response.json();
        
        if (!data.erro) {
          setFormData(prev => ({
            ...prev,
            rua: data.logradouro || '',
            bairro: data.bairro || '',
            cidade: data.localidade || '',
            cep: formatCep(cep),
            complemento: '' // Limpar complemento ao buscar novo CEP
          }));
        } else {
          Swal.fire({
            icon: 'warning',
            title: 'CEP não encontrado',
            text: 'O CEP informado não foi encontrado. Verifique e tente novamente.',
            timer: 3000,
            showConfirmButton: false
          });
        }
      } catch (error) {
        console.error('Erro ao buscar CEP:', error);
        Swal.fire({
          icon: 'error',
          title: 'Erro ao buscar CEP',
          text: 'Não foi possível buscar o endereço. Tente novamente.',
          timer: 3000,
          showConfirmButton: false
        });
      } finally {
        setIsLoadingCep(false);
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validação básica
    const requiredFields = editingId
      ? ['nome', 'telefone'] // Durante edição, CPF não é obrigatório
      : ['nome', 'cpf', 'telefone']; // Durante cadastro, email e CEP não são obrigatórios

    const missingFields = requiredFields.filter(field => !formData[field]);

    if (missingFields.length > 0) {
      Swal.fire({
        icon: 'error',
        title: 'Campos obrigatórios',
        text: 'Por favor, preencha todos os campos obrigatórios.',
        timer: 2000,
        showConfirmButton: false
      });
      return;
    }

    setIsLoading(true);

    // Set once the CPF really changed, so a later failure can say so.
    let cpfTrocado = false;
    try {
      if (editingId) {
        const cpfSemMascara = removerMascara(formData.cpf);

        // The CPF changes first and on its own endpoint: when it belongs to
        // someone else the server refuses (409, naming the owner) and nothing
        // of this edit is saved, instead of saving the rest and hiding the refusal.
        if (isAdministrator && cpfSemMascara && cpfSemMascara !== originalCpf) {
          await clientService.atualizarCPF(editingId, cpfSemMascara);
          cpfTrocado = true;
        }

        // No cpf key: update/ keeps the stored one (the CPF changed above, if at all).
        const updateData = {
          nome: formData.nome,
          email: formData.email,
          telefone: formData.telefone ? formData.telefone.replace(/\D/g, '') : '',
          cep: formData.cep,
          rua: formData.rua,
          numero: formData.numero,
          bairro: formData.bairro,
          complemento: formData.complemento,
          cidade: formData.cidade
        };
        await clientService.atualizar(editingId, updateData);

        setEditingId(null);
        setOriginalCpf('');

        Swal.fire({
          icon: 'success',
          title: 'Cliente atualizado!',
          text: 'Os dados do cliente foram atualizados com sucesso.',
          timer: 2000,
          showConfirmButton: false
        });
      } else {
        // Adicionar novo cliente
        // Remover máscaras do CPF e telefone
        const cpfSemMascara = removerMascara(formData.cpf);

        const createData = {
          nome: formData.nome,
          cpf: cpfSemMascara,
          email: formData.email,
          telefone: formData.telefone ? formData.telefone.replace(/\D/g, '') : '',
          cep: formData.cep,
          rua: formData.rua,
          numero: formData.numero,
          bairro: formData.bairro,
          complemento: formData.complemento,
          cidade: formData.cidade
        };
        await clientService.criar(createData);

        Swal.fire({
          icon: 'success',
          title: 'Cliente cadastrado!',
          text: 'O cliente foi cadastrado com sucesso.',
          timer: 2000,
          showConfirmButton: false
        });
      }

      // Recarregar lista de clientes
      setCurrentPage(1);
      await loadClientes(1, searchTerm);

      // Limpar formulário
      setFormData({
        nome: '',
        cpf: '',
        telefone: '',
        email: '',
        cep: '',
        rua: '',
        numero: '',
        bairro: '',
        complemento: '',
        cidade: ''
      });
    } catch (error) {
      console.error('Erro ao salvar cliente:', error);
      // The server's pt-BR message names whose CPF it is; axios's own
      // "Request failed with status code 409" told the attendant nothing.
      const mensagem = apiErrorMessage(error, 'Não foi possível salvar o cliente. Tente novamente.');
      if (cpfTrocado) {
        // The CPF is already the new one: keep the form in step so a retry
        // does not try to change it again.
        setOriginalCpf(removerMascara(formData.cpf));
      }
      // No timer: a refused CPF must stay on screen until it is read.
      Swal.fire({
        icon: 'error',
        title: 'Erro ao salvar cliente',
        text: cpfTrocado ? `O CPF foi alterado, mas os demais dados não foram salvos. ${mensagem}` : mensagem,
        confirmButtonText: 'Entendi'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (cliente) => {
    window.scrollTo(0, 0);
    // Mapear os dados do cliente para o formato do formulário
    // cpf_formatted is "" for a client without a real CPF (an infant's
    // CRIANCA-… identifier, null); reading digits out of cpf would show "77"
    // and, on save, try to set it as a CPF. cpf is the fallback for an older API.
    const cpfAtual = cliente.has_cpf === false
      ? ''
      : (cliente.cpf_formatted || (/^\d{11}$/.test(removerMascara(cliente.cpf || '')) ? cliente.cpf : ''));
    setOriginalCpf(removerMascara(cpfAtual));
    const clienteData = {
      nome: cliente.name || '',
      cpf: cpfAtual,
      telefone: cliente.phone ? (cliente.phone.startsWith('+') ? cliente.phone : `+55${cliente.phone.substring(2)}`) : '', // Remover 55 do início e adicionar +55
      email: cliente.email || '',
      cep: cliente.address?.cep || '',
      rua: cliente.address?.street ? capitalizeText(cliente.address.street) : '',
      numero: cliente.address?.number || '',
      bairro: cliente.address?.neighborhood ? capitalizeText(cliente.address.neighborhood) : '',
      complemento: cliente.address?.complemento ? capitalizeText(cliente.address.complemento) : '',
      cidade: cliente.address?.city ? capitalizeText(cliente.address.city) : ''
    };
    setFormData(clienteData);
    setEditingId(cliente.id);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setOriginalCpf('');
    setFormData({
      nome: '',
      cpf: '',
      telefone: '',
      email: '',
      cep: '',
      rua: '',
      numero: '',
      bairro: '',
      complemento: '',
      cidade: ''
    });
  };

  const handleShowHistory = (cliente) => {
    navigate(`/clientes/${cliente.id}/historico`);
  };

  const handleDeleteClient = async (cliente) => {
    const confirmed = await confirmDestructive({
      title: `Excluir ${capitalizeText(cliente.name || 'este cliente')}?`,
      text: 'O cadastro sai da lista. As ordens de serviço dele continuam guardadas.',
      confirmText: 'Excluir cliente',
    });
    if (!confirmed) return;

    try {
      await clientService.excluir(cliente.id);
    } catch (error) {
      appSwal.fire({ title: 'Não foi possível excluir', text: apiErrorMessage(error, 'Tente novamente.'), icon: 'error', confirmButtonText: 'Entendi' });
      return;
    }
    // The reload used to call an undefined fetchClientes, so a successful
    // delete ended in "Erro"; reload outside the try so that never recurs.
    appSwal.fire({ title: 'Cliente excluído', icon: 'success', timer: 2000, showConfirmButton: false });
    loadClientes(currentPage, searchTerm);
  };

  // Função para formatar o endereço
  const formatAddress = (address) => {
    if (!address) return '-';
    
    const parts = [];
    if (address.street) parts.push(capitalizeText(address.street));
    if (address.number) parts.push(address.number);
    if (address.complemento) parts.push(capitalizeText(address.complemento));
    if (address.neighborhood) parts.push(capitalizeText(address.neighborhood));
    if (address.city) parts.push(capitalizeText(address.city));
    if (address.cep) parts.push(address.cep);
    
    return parts.length > 0 ? parts.join(', ') : '-';
  };

  // Carregamento inicial e busca com debounce
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadClientes(1, searchTerm);
    }, searchTerm === '' ? 0 : 500);
    
    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  // Handler para mudança de página
  const handlePageChange = (event, value) => {
    setCurrentPage(value);
    loadClientes(value, searchTerm);
  };

  return (
    <>
      <Header nomeHeader={'Clientes'} />
      <div className="clientes-container">

        {/* Formulário de Cadastro */}
        <div className="form-section mb-4" style={{ backgroundColor: 'var(--color-bg-card)' }}>
          <div className="form-header">
            <h2 style={{ fontSize: '18px' }}>{editingId ? 'Editar Cliente' : 'Cadastrar Novo Cliente'}</h2>
            {isLoading && (
              <div className="loading-indicator">
                <div className="spinner" style={{ color: 'var(--color-accent)'}}></div>
                <span>Salvando...</span>
              </div>
            )}
          </div>
          <form onSubmit={handleSubmit} className="cliente-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="nome">Nome Completo *</label>
                <input
                  type="text"
                  id="nome"
                  name="nome"
                  value={formData.nome ? capitalizeText(formData.nome) : ''}
                  onChange={handleInputChange}
                  required
                  placeholder="Digite o nome completo"
                  style={{ height: '35px' }}
                  disabled={isLoading}
                />
              </div>
              <div className="form-group">
                <label htmlFor="cpf">CPF *</label>
                <input
                  type="text"
                  id="cpf"
                  name="cpf"
                  value={formData.cpf ? mascaraCPF(removerMascara(formData.cpf)) : ''}
                  onChange={handleInputChange}
                  required={!editingId}
                  placeholder="000.000.000-00"
                  style={{ height: '35px' }}
                  disabled={isLoading || (editingId && !isAdministrator)}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="telefone">Telefone *</label>
                <PhoneInput
                  international
                  defaultCountry="BR"
                  value={formData.telefone}
                  onChange={handlePhoneChange}
                  placeholder="(00) 00000-0000"
                  labels={ptBR}
                  className="phone-input"
                  disabled={isLoading}
                />
              </div>
              <div className="form-group">
                <label htmlFor="email">E-mail</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="email@exemplo.com"
                  style={{ height: '35px' }}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="cep">CEP</label>
                <div className="cep-input-container">
                  <input
                    type="text"
                    id="cep"
                    name="cep"
                    value={formData.cep || ''}
                    onChange={handleCepChange}
                    placeholder="00000-000"
                    style={{ height: '35px', width: '100%' }}
                    disabled={isLoading}
                  />
                  {isLoadingCep && (
                    <div className="cep-loading">
                      <div className="spinner" style={{ color: 'var(--color-accent)'}}></div>
                    </div>
                  )}
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="rua">Logradouro *</label>
                <input
                  type="text"
                  id="rua"
                  name="rua"
                  value={formData.rua || ''}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    rua: e.target.value
                  }))}
                  placeholder="Digite o logradouro"
                  style={{ height: '35px' }}
                  disabled={isLoading || isLoadingCep}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="numero">Número *</label>
                <input
                  type="text"
                  id="numero"
                  name="numero"
                  value={formData.numero || ''}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    numero: e.target.value
                  }))}
                  placeholder="Número"
                  style={{ height: '35px' }}
                  disabled={isLoading || isLoadingCep}
                />
              </div>
              <div className="form-group">
                <label htmlFor="complemento">Complemento</label>
                <input
                  type="text"
                  id="complemento"
                  name="complemento"
                  value={formData.complemento || ''}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    complemento: e.target.value
                  }))}
                  placeholder="Apartamento, casa, etc."
                  style={{ height: '35px' }}
                  disabled={isLoading || isLoadingCep}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="bairro">Bairro *</label>
                <input
                  type="text"
                  id="bairro"
                  name="bairro"
                  value={formData.bairro || ''}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    bairro: e.target.value
                  }))}
                  placeholder="Digite o bairro"
                  style={{ height: '35px' }}
                  disabled={isLoading || isLoadingCep}
                />
              </div>
              <div className="form-group">
                <label htmlFor="cidade">Cidade *</label>
                <input
                  type="text"
                  id="cidade"
                  name="cidade"
                  value={formData.cidade || ''}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    cidade: e.target.value
                  }))}
                  placeholder="Digite a cidade"
                  style={{ height: '35px' }}
                  disabled={isLoading || isLoadingCep}
                />
              </div>
            </div>




            <div className="form-actions-clientes">
              {editingId && (
                <Button
                  text="Cancelar"
                  type="button"
                  variant="disabled"
                  onClick={handleCancelEdit}
                  disabled={isLoading}
                  style={{ width: 'fit-content', marginLeft: 'auto' }}
                />
              )}
              <Button
                text={isLoading ? 'Salvando...' : (editingId ? 'Atualizar' : 'Cadastrar')}
                type="submit"
                variant="primary"
                disabled={isLoading}
                style={{ width: 'fit-content', marginLeft: editingId ? '10px' : 'auto' }}
              />
            </div>
          </form>
        </div>

        {/* Listagem de Clientes */}
        <div className="list-section">
          <div className="list-header">
            <h2 style={{ fontSize: '18px', color: 'var(--color-text-primary)' }}>
              Clientes Cadastrados
              {isLoadingClientes && (
                <span style={{ fontSize: '14px', color: 'var(--color-text-secondary)', marginLeft: '8px', fontWeight: 'normal' }}>
                  (Carregando...)
                </span>
              )}
            </h2>
            <div className="search-container">
              <input
                type="search"
                placeholder="Buscar por nome, CPF ou telefone"
                aria-label="Buscar cliente por nome, CPF ou telefone"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
              <i className="bi bi-search search-icon" aria-hidden="true"></i>
            </div>
          </div>

          <div className={`clientes-list ${isLoadingClientes && hasLoadedClientes ? 'is-refreshing' : ''}`} aria-busy={isLoadingClientes}>
            {isLoadingClientes && !hasLoadedClientes ? (
              // Renderizar skeletons durante o carregamento
              Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="cliente-skeleton">
                  <div className="skeleton-avatar"></div>
                  <div className="skeleton-content">
                    <div className="skeleton-name"></div>
                    <div className="skeleton-details">
                      <div className="skeleton-detail"></div>
                      <div className="skeleton-detail"></div>
                    </div>
                  </div>
                </div>
              ))
            ) : error ? (
              <div className="error-state">
                <i className="bi bi-exclamation-triangle"></i>
                <h3>Erro ao carregar clientes</h3>
                <p>{error}</p>
                <Button variant="primary" text="Tentar novamente" iconName="arrow-clockwise" iconPosition="left" onClick={() => loadClientes(currentPage, searchTerm)} disabled={isLoadingClientes} style={{ width: 'fit-content' }} />
              </div>
            ) : clientes.length === 0 ? (
              <div className="no-results">
                <i className="bi bi-people" style={{ color: 'var(--color-accent)'}}></i>
                <p>Nenhum cliente encontrado</p>
              </div>
            ) : (
              <>
              <div className="clientes-table">
                <div className="table-header">
                  <div className="header-cell">Nome</div>
                  <div className="header-cell">CPF</div>
                  <div className="header-cell">Telefone</div>
                  <div className="header-cell">E-mail</div>
                  <div className="header-cell">Endereço</div>
                  <div className="header-cell">Ações</div>
                </div>
                {clientes.map(cliente => {
                  const isInfant = cliente?.is_infant === true || cliente?.cpf?.startsWith('CRIANCA-');
                  return (
                  <div
                    key={cliente.id}
                    className="table-row table-row--clickable"
                    // Whole row opens the history (OS-7); buttons inside keep their own action.
                    onClick={(e) => { if (!e.target.closest('button')) handleShowHistory(cliente); }}
                  >
                                         <div className="table-cell">
                       <div className="cliente-info">
                                                    <div className="cliente-avatar">
                             {cliente.name ? cliente.name.charAt(0).toUpperCase() : '?'}
                           </div>
                         <span className="cliente-nome">{cliente.name ? capitalizeText(cliente.name) : '-'}</span>
                         {isInfant && <span className="badge-infant">Criança</span>}
                       </div>
                     </div>
                     <div className="table-cell">
                       {isInfant ? 'Criança' : (cliente.cpf ? mascaraCPF(removerMascara(cliente.cpf)) : '-')}
                     </div>
                     <div className="table-cell">
                       {formatarTelefoneParaExibicao(cliente.phone)}
                     </div>
                     <div className="table-cell">
                       {cliente.email || '-'}
                     </div>
                                         <div className="table-cell">
                       {formatAddress(cliente.address)}
                     </div>
                    <div className="table-cell">
                      <div className="cliente-actions">
                        <button
                          type="button"
                          onClick={() => handleEdit(cliente)}
                          className="btn-edit-profile"
                          title="Editar cliente"
                          aria-label={`Editar ${capitalizeText(cliente.name || 'cliente')}`}
                        >
                          <i className="bi bi-pencil" aria-hidden="true"></i>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShowHistory(cliente)}
                          className="btn-details"
                          title="Ver histórico"
                          aria-label={`Ver histórico de ${capitalizeText(cliente.name || 'cliente')}`}
                        >
                          <i className="bi bi-box-arrow-up-right" aria-hidden="true"></i>
                        </button>
                        {isAdministrator && (
                          <button
                            type="button"
                            onClick={() => handleDeleteClient(cliente)}
                            className="btn-edit-profile"
                            title="Excluir cliente"
                            aria-label={`Excluir ${capitalizeText(cliente.name || 'cliente')}`}
                            style={{ color: '#d33' }}
                          >
                            <i className="bi bi-trash" aria-hidden="true"></i>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
                })}
              </div>
              
              {/* Paginação */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '24px', flexWrap: 'wrap' }}>
                  <Pagination
                    count={totalPages}
                    page={currentPage}
                    onChange={handlePageChange}
                    color="primary"
                    disabled={isLoadingClientes}
                    showFirstButton
                    showLastButton
                  />
                </div>
              )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Clientes; 