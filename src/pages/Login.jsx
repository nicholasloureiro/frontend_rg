import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Mail, Lock, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import '../styles/Login.css';
import logo from '../assets/logo.png';
import { login as loginService } from '../services/authService';
import { mascaraCPF } from '../utils/Mascaras';
import { useAuth } from '../hooks/useAuth';
import Button from '../components/Button';
import { loginErrorMessage, safeRedirect } from '../utils/authRedirect';

const Login = () => {
  const { login, getCurrentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    rememberMe: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showLogoCard, setShowLogoCard] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      setShowLogoCard(window.innerWidth < 1024);
    };

    // Define o estado inicial
    handleResize();

    // Adiciona listener de resize
    window.addEventListener('resize', handleResize);

    // Limpa o listener quando o componente desmonta
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    // Limpa a mensagem de erro quando o usuário começa a digitar
    if (errorMessage) {
      setErrorMessage('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(''); // Limpa mensagens de erro anteriores

    try {
      // Remove a máscara do CPF antes de enviar
      const usernameSemMascara = formData.username.replace(/\D/g, '');
      const data = await loginService(usernameSemMascara, formData.password);

      // Salva os tokens no Redux primeiro (sem dados do usuário)
      login(null, data.access, data.refresh);

      await getCurrentUser();

      // Back to the page that sent the user here; only internal paths.
      navigate(safeRedirect(searchParams.get('redirect')), { replace: true });

    } catch (error) {
      setErrorMessage(loginErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-main-container">
      <div className="login-left">
        <div className="login-header-section">
          <div className="login-header-content">
            <img src={logo} alt="Logo" className="login-header-logo" />
            <h1 className="login-header-title">Roupa de Gala</h1>
          </div>
        </div>
        <div className="login-left-content">
          <h1 className="login-title">Bem-vindo de volta</h1>
          <h2 className="login-highlight">Faça login para continuar</h2>
          <p className="login-desc">Acesse a plataforma exclusiva de gerenciamento da Roupas de Gala. Organize clientes, pedidos e acervos com praticidade, segurança e sofisticação.</p>
          <div className="login-left-content-labels d-flex flex-column gap-4 mt-4">
            <span className="login-left-content-label"><i className="bi bi-people" style={{ color: '#10a3ff', padding: 7, borderRadius: 100, backgroundColor: '#8f8f8faa' }}></i> Gestão de clientes e pedidos</span>
            <span className="login-left-content-label"><i className="bi bi-shield-check" style={{ color: '#10a3ff', padding: 7, borderRadius: 100, backgroundColor: '#8f8f8faa' }}></i> Controle de ternos e acessórios</span>
            <span className="login-left-content-label"><i className="bi bi-star" style={{ color: '#10a3ff', padding: 7, borderRadius: 100, backgroundColor: '#8f8f8faa' }}></i> Elegância e sofisticação</span>
          </div>
        </div>
      </div>
      <div className="login-card">
        {showLogoCard && (
          <div className="login-card-logo-container mb-5 d-flex justify-content-center">
            <img src={logo} alt="Logo" className="login-card-logo" style={{ width: 100, height: 100, objectFit: 'cover' }} />
          </div>
        )}
        <div className="login-header">
          <h1>Login</h1>
          <p>Entre com suas credenciais para acessar sua conta</p>
        </div>
        <form onSubmit={handleSubmit} className="login-form">
          <div className="input-group mb-4">
            <label htmlFor="input-login" className='input-label'>CPF</label>
            <div className="input-wrapper">
              <User size={20} className="input-icon" />
              <input
                type="text"
                name="username"
                value={mascaraCPF(formData.username)}
                onChange={handleInputChange}
                placeholder="Digite seu CPF"
                required
                autoComplete="username"
                inputMode="numeric"
                className="form-input"
                id='input-login'
              />
            </div>
          </div>
          <div className="input-group mb-2">
            <label htmlFor="input-password" className='input-label'>Senha</label>
            <div className="input-wrapper">
              <Lock size={20} className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Digite sua senha"
                required
                className="form-input"
                id='input-password'
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="password-toggle"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {!showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className='login-button-container w-100 mb-2 mt-3' style={{ display: 'flex', justifyContent: 'flex-end' }}>

            {/* type=submit inside the form: Enter in any field logs in. */}
            <Button text={isLoading ? 'Entrando…' : 'Entrar'} type="submit" disabled={isLoading} />
          </div>
          {errorMessage && (
            <div className="error-message-login mt-3" role="alert">
              {errorMessage}
            </div>
          )}
        </form>

      </div>
    </div>
  );
};

export default Login; 