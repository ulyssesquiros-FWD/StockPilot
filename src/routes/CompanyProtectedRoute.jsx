import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingState from '../components/ui/LoadingState';
import ForbiddenState from '../components/ui/ForbiddenState';

export default function CompanyProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingState message="Verificando empresa activa..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!user.businessId) {
    return (
      <ForbiddenState
        title="Sin empresa activa seleccionada"
        message="Tu cuenta no tiene una empresa activa vinculada para esta operación."
      />
    );
  }

  return children;
}
