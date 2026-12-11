import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthContextProvider, useAuth } from './context/AuthContext';
import Dashboard from './views/Dashboard';
import Login from './views/Login';
import Signup from './views/Signup';
import VerifyEmail from './views/VerifyEmail';

// Protected Route Wrapper
const ProtectedRoute = ({ children, isAuthenticated }) => {
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

const AppContent = () => {
  const { loading, isAuthenticated } = useAuth();

  // Accessible Loading Spinner during initial session restoration
  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-blue-600 dark:text-blue-400 transition-colors">
        <Loader2 className="animate-spin mb-4 w-9 h-9" />
        <p className="font-semibold text-slate-600 dark:text-slate-400 text-sm tracking-tight">
          Restoring BizPilot Session...
        </p>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        {/* PUBLIC AUTH & ONBOARDING ROUTES */}
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Login />}
        />
        <Route
          path="/signup"
          element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Signup />}
        />
        <Route path="/verify-email" element={<VerifyEmail />} />

        {/* ROLE-AWARE PROTECTED PORTAL */}
        <Route
          path="/dashboard/*"
          element={
            <ProtectedRoute isAuthenticated={isAuthenticated}>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* CATCH-ALL REDIRECT */}
        <Route
          path="*"
          element={<Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />}
        />
      </Routes>
    </Router>
  );
};

const App = () => {
  return (
    <AuthContextProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </AuthContextProvider>
  );
};

export default App;
