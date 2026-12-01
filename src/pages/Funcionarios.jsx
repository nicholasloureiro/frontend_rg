import React, { useState, useEffect } from "react";
import {
  mascaraCPF,
  mascaraTelefone,
  removerMascara,
  formatarTelefoneParaExibicao,
} from "../utils/Mascaras";
import { capitalizeText } from "../utils/capitalizeText";
import PhoneInput from "react-phone-number-input";
import { PHONE_INPUT_PROPS, phoneToApi, toPhoneInputValue } from "../utils/phone";
import Swal from "sweetalert2";
import { escapeHtml } from "../utils/swal";
import { useAuth } from "../hooks/useAuth";
import { employeePermissions, canCreateEmployee } from "../utils/employeePermissions";
import "../styles/Funcionarios.css";
import Header from "../components/Header";
import Button from "../components/Button";
import EmployeeCardSkeleton from "../components/EmployeeCardSkeleton";
import {
  registerEmployee,
  getEmployees,
  updateEmployee,
  toggleEmployeeStatus,
} from "../services/employeeService";
import CustomSelect from "../components/CustomSelect";

const Funcionarios = () => {
  const { user } = useAuth();
  const [funcionarios, setFuncionarios] = useState([]);
  const [formData, setFormData] = useState({
    name: "",
    cpf: "",
    phone: "",
    email: "",
    role: "",
  });
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Carregar dados da API
    loadEmployees();
  }, []);

  const loadEmployees = async () => {
    setIsLoadingEmployees(true);
    setError(null);
    try {
      const data = await getEmployees();
      // Garante que funcionarios sempre será um array
      setFuncionarios(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Erro ao carregar funcionários:", error);
      setError(
        "Não foi possível carregar a lista de funcionários. Tente novamente."
      );
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let formattedValue = value;

    // Aplicar máscaras conforme o campo
    if (name === "cpf") {
      formattedValue = mascaraCPF(value);
    }

    setFormData((prev) => ({
      ...prev,
      [name]: formattedValue,
    }));
  };

  const handlePhoneChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      phone: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validação básica
    const requiredFields = editingId
      ? ["name", "phone", "email", "role"] // Durante edição, CPF não é obrigatório
      : ["name", "cpf", "phone", "email", "role"]; // Durante cadastro, todos são obrigatórios

    const missingFields = requiredFields.filter((field) => !formData[field]);

    if (missingFields.length > 0) {
      Swal.fire({
        icon: "error",
        title: "Campos obrigatórios",
        text: "Por favor, preencha todos os campos obrigatórios.",
        timer: 2000,
        showConfirmButton: false,
      });
      return;
    }

    setIsLoading(true);

    try {
      if (editingId) {
        // Editar funcionário existente
        // Remover máscaras do CPF e telefone
        const cpfSemMascara = removerMascara(formData.cpf);

        const updateData = {
          name: formData.name,
          email: formData.email,
          phone: phoneToApi(formData.phone),
          role: formData.role,
        };
        await updateEmployee(editingId, updateData);
        setEditingId(null);

        Swal.fire({
          icon: "success",
          title: "Funcionário atualizado!",
          text: "Os dados do funcionário foram atualizados com sucesso.",
          timer: 2000,
          showConfirmButton: false,
        });
      } else {
        // Adicionar novo funcionário
        // Remover máscaras do CPF e telefone
        const cpfSemMascara = removerMascara(formData.cpf);

        const createData = {
          name: formData.name,
          cpf: cpfSemMascara,
          email: formData.email,
          phone: phoneToApi(formData.phone),
          role: formData.role,
        };

        const response = await registerEmployee(createData);

        Swal.fire({
          icon: "success",
          title: "Funcionário cadastrado!",
          html: `<p>O funcionário foi cadastrado com sucesso.</p>
                 <p style="font-weight:bold;color:#CBA135;font-size:18px;">Senha gerada: <span style="background:#fff3cd;padding:4px 8px;border-radius:4px;">${escapeHtml(response.password)}</span></p>
                 <p style="color:#b91c1c;">Guarde esta senha com cuidado!<br/>Ela é exibida apenas agora e não poderá ser recuperada depois.</p>`,
          showConfirmButton: true,
          confirmButtonText: "Fechar",
          confirmButtonColor: "#CBA135",
          allowOutsideClick: false,
          didOpen: () => {
            const btn = Swal.getConfirmButton();
            btn.disabled = true;
            let seconds = 10;
            btn.textContent = `Fechar (${seconds})`;
            const interval = setInterval(() => {
              seconds--;
              btn.textContent = `Fechar (${seconds})`;
              if (seconds <= 0) {
                clearInterval(interval);
                btn.textContent = "Fechar";
                btn.disabled = false;
              }
            }, 1000);
          },
        });
      }

      // Recarregar lista de funcionários
      setIsLoadingEmployees(true);
      await loadEmployees();

      // Limpar formulário
      setFormData({
        name: "",
        cpf: "",
        phone: "",
        email: "",
        role: "",
      });
    } catch (error) {
      console.error("Erro ao salvar funcionário:", error);
      Swal.fire({
        icon: "error",
        title: "Erro ao salvar funcionário",
        text: error.error || "Ocorreu um erro ao salvar o funcionário.",
        timer: 2000,
        showConfirmButton: false,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEdit = (funcionario) => {
    window.scrollTo(0, 0);
    // Mapear os dados do funcionário para o formato do formulário
    const funcionarioData = {
      name: funcionario.name || "",
      cpf: funcionario.cpf || "",
      phone: toPhoneInputValue(funcionario.phone),
      email: funcionario.email || "",
      role: funcionario.role || "",
    };
    setFormData(funcionarioData);
    // Usar person_id se disponível, senão usar id
    setEditingId(funcionario.person_id || funcionario.id);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setFormData({
      name: "",
      cpf: "",
      phone: "",
      email: "",
      role: "",
    });
  };

  const handleToggleStatus = async (funcionario) => {
    const personId = funcionario.person_id || funcionario.id;
    const newStatus = !funcionario.active;

    // Confirmação antes de alterar o status
    const result = await Swal.fire({
      icon: "question",
      title: "Confirmar alteração",
      text: `Deseja ${
        newStatus ? "ativar" : "desativar"
      } o funcionário ${capitalizeText(funcionario.name)}?`,
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      confirmButtonText: "Sim",
      confirmButtonColor: "var(--color-accent)",
      cancelButtonColor: "transparent",
      reverseButtons: true,
    });

    // Se o usuário cancelou, não faz nada
    if (!result.isConfirmed) {
      return;
    }

    try {
      await toggleEmployeeStatus(personId, newStatus);

      Swal.fire({
        icon: "success",
        title: "Status alterado!",
        text: `Funcionário ${
          newStatus ? "ativado" : "desativado"
        } com sucesso.`,
        timer: 2000,
        showConfirmButton: false,
      });

      // Recarregar lista de funcionários
      setIsLoadingEmployees(true);
      await loadEmployees();
    } catch (error) {
      console.error("Erro ao alterar status do funcionário:", error);
      Swal.fire({
        icon: "error",
        title: "Erro ao alterar status",
        text:
          error.error ||
          error.message ||
          "Ocorreu um erro ao alterar o status do funcionário.",
        timer: 2000,
        showConfirmButton: false,
      });
    }
  };

  const filteredFuncionarios = funcionarios.filter(
    (funcionario) =>
      funcionario.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      funcionario.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      funcionario.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const permissionsFor = (funcionario) =>
    employeePermissions(funcionario, { user, employees: funcionarios });
  const editingEmployee = editingId
    ? funcionarios.find((f) => (f.person_id || f.id) === editingId)
    : null;
  // Creating is admin-only in the API; others only see the form to fix their own data.
  const showForm = editingId ? true : canCreateEmployee(user);
  const roleLocked = editingEmployee ? !permissionsFor(editingEmployee).canChangeRole : !canCreateEmployee(user);

  const getCargoColor = (role) => {
    switch (role) {
      case "ADMINISTRADOR":
        return "#ef4444";
      case "ATENDENTE":
        return "#3b82f6";
      case "RECEPÇÃO":
        return "#10b981";
      default:
        return "#6b7280";
    }
  };

  return (
    <>
      <Header nomeHeader={"Funcionários"} />
      <div className="funcionarios-container">
        {!showForm && (
          <p className="form-section mb-4" role="note" style={{ backgroundColor: "var(--color-bg-card)" }}>
            Para cadastrar um funcionário, ativar ou desativar uma conta, fale com o administrador.
            Você pode corrigir os seus próprios dados pelo lápis no seu cartão.
          </p>
        )}
        {/* Formulário de Cadastro */}
        {showForm && (
        <div
          className="form-section mb-4"
          style={{ backgroundColor: "var(--color-bg-card)" }}
        >
          <div className="form-header">
            <h2 style={{ fontSize: "18px" }}>
              {editingId ? "Editar Funcionário" : "Cadastrar Novo Funcionário"}
            </h2>
            {isLoading && (
              <div className="loading-indicator">
                <div
                  className="spinner"
                  style={{ color: "var(--color-accent)" }}
                ></div>
                <span>Salvando...</span>
              </div>
            )}
          </div>
          <form onSubmit={handleSubmit} className="funcionario-form">
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="name">Nome Completo *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={capitalizeText(formData.name)}
                  onChange={handleInputChange}
                  required
                  placeholder="Digite o nome completo"
                  style={{ height: "35px" }}
                  disabled={isLoading}
                />
              </div>
              <div className="form-group">
                <label htmlFor="cpf">CPF *</label>
                <input
                  type="text"
                  id="cpf"
                  name="cpf"
                  value={mascaraCPF(removerMascara(formData.cpf))}
                  onChange={handleInputChange}
                  required={!editingId}
                  placeholder="000.000.000-00"
                  style={{ height: "35px" }}
                  disabled={isLoading || editingId}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="telefone">Telefone *</label>
                <PhoneInput
                  {...PHONE_INPUT_PROPS}
                  id="telefone"
                  value={formData.phone}
                  onChange={handlePhoneChange}
                  className="phone-input"
                  disabled={isLoading}
                />
              </div>
              <div className="form-group">
                <label htmlFor="email">E-mail *</label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  placeholder="email@exemplo.com"
                  style={{ height: "35px" }}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="form-row mb-0">
              <div className="form-group">
                <label htmlFor="cargo">Cargo *</label>
                <CustomSelect
                  id="role"
                  name="role"
                  value={formData.role}
                  onChange={(value) => setFormData(prev => ({ ...prev, role: value }))}
                  required
                  // The API refuses a role change from non-admins and a demotion of the last active admin.
                  disabled={isLoading || roleLocked}
                  options={[
                    { value: "", label: "Selecione um cargo" },
                    { value: "ADMINISTRADOR", label: "ADMINISTRADOR" },
                    { value: "ATENDENTE", label: "ATENDENTE" },
                    { value: "RECEPÇÃO", label: "RECEPÇÃO" },
                  ]}
                  style={{ height: "35px" }}
                />
              </div>
              <div className="form-group"></div>
            </div>

            <div className="form-actions-funcionarios">
              {editingId && (
                <Button
                  text="Cancelar"
                  type="button"
                  variant="disabled"
                  onClick={handleCancelEdit}
                  disabled={isLoading}
                  style={{ width: "fit-content", marginLeft: "auto" }}
                />
              )}
              <Button
                text={
                  isLoading
                    ? "Salvando..."
                    : editingId
                    ? "Atualizar"
                    : "Cadastrar"
                }
                type="submit"
                variant="primary"
                disabled={isLoading}
                style={{
                  width: "fit-content",
                  marginLeft: editingId ? "10px" : "auto",
                }}
              />
            </div>
          </form>
        </div>
        )}

        {/* Listagem de Funcionários */}
        <div className="list-section">
          <div className="list-header">
            <h2
              style={{ fontSize: "18px", color: "var(--color-text-primary)" }}
            >
              Funcionários Cadastrados
              {isLoadingEmployees && (
                <span
                  style={{
                    fontSize: "14px",
                    color: "var(--color-text-secondary)",
                    marginLeft: "8px",
                    fontWeight: "normal",
                  }}
                >
                  (Carregando...)
                </span>
              )}
            </h2>
            <div className="search-container">
              <input
                type="text"
                placeholder="Buscar funcionários..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
                disabled={isLoadingEmployees}
              />
              <i className="bi bi-search search-icon"></i>
            </div>
          </div>

          <div className="funcionarios-grid">
            {isLoadingEmployees ? (
              // Renderizar skeletons durante o carregamento
              Array.from({ length: 8 }).map((_, index) => (
                <EmployeeCardSkeleton key={index} />
              ))
            ) : error ? (
              <div className="error-state">
                <i className="bi bi-exclamation-triangle"></i>
                <h3>Erro ao carregar funcionários</h3>
                <p>{error}</p>
                <Button
                  variant="primary"
                  text="Tentar novamente"
                  iconName="arrow-clockwise"
                  iconPosition="left"
                  onClick={loadEmployees}
                  disabled={isLoadingEmployees}
                  style={{ width: "fit-content" }}
                />
              </div>
            ) : filteredFuncionarios.length === 0 ? (
              <div className="no-results">
                <i
                  className="bi bi-people"
                  style={{ color: "var(--color-accent)" }}
                ></i>
                <p>Nenhum funcionário encontrado</p>
              </div>
            ) : (
              filteredFuncionarios.map((funcionario) => (
                <div
                  key={funcionario.id}
                  className={`funcionario-card ${
                    !funcionario.active ? "inactive" : ""
                  }`}
                >
                  <div className="funcionario-header">
                    <div className="funcionario-info">
                      <h3>{capitalizeText(funcionario.name)}</h3>
                      <span
                        className="cargo-badge"
                        style={{
                          backgroundColor: getCargoColor(funcionario.role),
                        }}
                      >
                        {funcionario.role}
                      </span>
                    </div>
                    <div className="funcionario-actions">
                      {permissionsFor(funcionario).canEdit && (
                      <button
                        onClick={() => handleEdit(funcionario)}
                        className="btn-edit"
                        title="Editar"
                        aria-label={`Editar ${capitalizeText(funcionario.name)}`}
                      >
                        <i className="bi bi-pencil" aria-hidden="true"></i>
                      </button>
                      )}
                      {/* Hidden, not just refused: an attendant deactivated the only admin here. */}
                      {permissionsFor(funcionario).canToggle && (
                      <button
                        onClick={() => handleToggleStatus(funcionario)}
                        className={`btn-toggle-status ${
                          funcionario.active ? "deactivate" : "activate"
                        }`}
                        title={funcionario.active ? "Desativar" : "Ativar"}
                        aria-label={`${funcionario.active ? "Desativar" : "Ativar"} ${capitalizeText(funcionario.name)}`}
                      >
                        <i
                          className={`bi ${
                            funcionario.active
                              ? "bi-person-x"
                              : "bi-person-check"
                          }`}
                        ></i>
                      </button>
                      )}
                    </div>
                  </div>

                  <div className="funcionario-details">
                    <div className="detail-item">
                      <i className="bi bi-person"></i>
                      <span>{mascaraCPF(removerMascara(funcionario.cpf))}</span>
                    </div>
                    <div className="detail-item">
                      <i className="bi bi-telephone"></i>
                      <span>
                        {formatarTelefoneParaExibicao(funcionario.phone)}
                      </span>
                    </div>
                    <div className="detail-item">
                      <i className="bi bi-envelope"></i>
                      <span>{funcionario.email}</span>
                    </div>
                    <div className="detail-item">
                      <i
                        className={`bi ${
                          funcionario.active ? "bi-check-circle" : "bi-x-circle"
                        }`}
                      ></i>
                      <span
                        className={`status-text ${
                          funcionario.active ? "active" : "inactive"
                        }`}
                      >
                        {funcionario.active ? "Ativo" : "Inativo"}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default Funcionarios;
