import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { loginPathFor } from '../utils/authRedirect';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    // Keep the page the user asked for, so login can bring them back (AM-13).
    return <Navigate to={loginPathFor(location)} replace />;
  }

  return children;
};

export default ProtectedRoute;
