import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import Login from './pages/Login'
import Sidebar from './components/Sidebar'
import ProtectedRoute from './components/ProtectedRoute'
import { useTheme } from './hooks/useTheme'
import { useNavigate } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import { setSidebarState } from './store/slices/sidebarSlice'
import { useAuth } from './hooks/useAuth'
import 'react-phone-number-input/style.css';
import './App.css'
import { loginPathFor } from './utils/authRedirect';

const Home = lazy(() => import('./pages/Home'))
const Funcionarios = lazy(() => import('./pages/Funcionarios'))
const Clientes = lazy(() => import('./pages/Clientes'))
const Triagem = lazy(() => import('./pages/Triagem'))
const OrdemServico = lazy(() => import('./pages/OrdemServico'))
const Produtos = lazy(() => import('./pages/Produtos'))
const ProdutosConfig = lazy(() => import('./pages/ProdutosConfig'))
const Eventos = lazy(() => import('./pages/Eventos'))
const EventoDetalhes = lazy(() => import('./pages/EventoDetalhes'))
const ClienteHistorico = lazy(() => import('./pages/ClienteHistorico'))
const Financeiro = lazy(() => import('./pages/Financeiro'))
const Planilha = lazy(() => import('./pages/Planilha'))
const Vouchers = lazy(() => import('./pages/Vouchers'))
const Reclamacoes = lazy(() => import('./pages/Reclamacoes'))
const Motivos = lazy(() => import('./pages/Motivos'))
const Contrato = lazy(() => import('./pages/Contrato'))
const OsContrato = lazy(() => import('./pages/OsContrato'))

const PageFallback = () => (
  <div className="d-flex justify-content-center p-5">
    <div className="spinner-border" role="status" aria-label="Carregando página"></div>
  </div>
)

function AppContent() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated, getCurrentUser, isLoading } = useAuth();
  const isSidebarCollapsed = useSelector((state) => state.sidebar.isSidebarCollapsed);
  const location = useLocation();
  
  // Verifica se está na rota de login
  const isLoginPage = location.pathname === '/login';

  // Carrega os dados do usuário quando a aplicação inicia
  useEffect(() => {
    const initializeApp = async () => {
      // Verifica se há tokens no localStorage
      const accessToken = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');
      
      if (accessToken && refreshToken && !isAuthenticated) {
        try {
          await getCurrentUser();
        } catch (error) {
          // Se falhar ao carregar dados do usuário, limpa os tokens inválidos
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('userData');
          navigate(loginPathFor(location), { replace: true });
        }
      } else {
      }
    };

    initializeApp();
  }, []); // Executa apenas uma vez quando o componente monta

  useEffect(() => {
    // Se estiver autenticado e na rota raiz, redireciona para dashboard
    if (isAuthenticated && location.pathname === '/') {
      navigate('/dashboard');
    }
  }, [location.pathname, isAuthenticated, navigate]);

  // Mostra loading enquanto carrega os dados do usuário
  if (isLoading) {
    return (
      <div className="App d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
        <div className="text-center">
          <div className="spinner-border" role="status" style={{ width: '3rem', height: '3rem', color: 'var(--color-accent)'}}>
            <span className="visually-hidden">Carregando...</span>
          </div>
          <p className="mt-3">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      {!isLoginPage && <Sidebar setSideOpen={(c) => dispatch(setSidebarState(c))} />}
      <main className={`main-content ${isSidebarCollapsed && !isLoginPage ? 'collapsed' : ''} ${isLoginPage ? 'no-sidebar' : ''}`} id='main'>
        <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Rota raiz - redireciona para dashboard se autenticado, senão para login */}
          <Route path="/" element={
            isAuthenticated ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />
          } />
          
          {/* Rota de login - se já estiver autenticado, redireciona para dashboard */}
          <Route path="/login" element={
            isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />
          } />
          
          {/* Rotas protegidas */}
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          } />
          
          <Route path="/funcionarios" element={
            <ProtectedRoute>
              <Funcionarios />
            </ProtectedRoute>
          } />
          
          <Route path="/clientes" element={
            <ProtectedRoute>
              <Clientes />
            </ProtectedRoute>
          } />
          
          <Route path="/clientes/:id/historico" element={
            <ProtectedRoute>
              <ClienteHistorico />
            </ProtectedRoute>
          } />
          
          <Route path="/triagem" element={
            <ProtectedRoute>
              <Triagem />
            </ProtectedRoute>
          } />
          
          <Route path="/ordens" element={
            <ProtectedRoute>
              <OrdemServico />
            </ProtectedRoute>
          } />
          
          <Route path="/ordens/:id" element={
            <ProtectedRoute>
              <OrdemServico />
            </ProtectedRoute>
          } />

          <Route path="/ordens/:id/contrato" element={
            <ProtectedRoute>
              <OsContrato />
            </ProtectedRoute>
          } />

          <Route path="/eventos" element={
            <ProtectedRoute>
              <Eventos />
            </ProtectedRoute>
          } />
          
          <Route path="/eventos/:id" element={
            <ProtectedRoute>
              <EventoDetalhes />
            </ProtectedRoute>
          } />
          
          <Route path="/produtos" element={
            <ProtectedRoute>
              <Produtos />
            </ProtectedRoute>
          } />
          
          <Route path="/produtos-config" element={
            <ProtectedRoute>
              <ProdutosConfig />
            </ProtectedRoute>
          } />
          
          <Route path="/financeiro" element={
            <ProtectedRoute>
              <Financeiro />
            </ProtectedRoute>
          } />

          <Route path="/planilha" element={
            <ProtectedRoute>
              <Planilha />
            </ProtectedRoute>
          } />

          <Route path="/vouchers" element={
            <ProtectedRoute>
              <Vouchers />
            </ProtectedRoute>
          } />

          <Route path="/reclamacoes" element={
            <ProtectedRoute>
              <Reclamacoes />
            </ProtectedRoute>
          } />

          <Route path="/motivos" element={
            <ProtectedRoute>
              <Motivos />
            </ProtectedRoute>
          } />

          <Route path="/contrato" element={
            <ProtectedRoute>
              <Contrato />
            </ProtectedRoute>
          } />

          {/* Rota para qualquer caminho não encontrado */}
          <Route path="*" element={
            <ProtectedRoute>
              <Navigate to="/dashboard" replace />
            </ProtectedRoute>
          } />
        </Routes>
        </Suspense>
      </main>
    </div>
  )
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  )
}

export default App
