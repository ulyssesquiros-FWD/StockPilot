import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { normalizeRole } from '../utils/permissions';
import LoadingState from '../components/ui/LoadingState';

export default function RoleRoute({ allowedRoles = [], children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingState message="Validando permisos de rol..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const userRole = normalizeRole(user.role);
  if (userRole === 'admin') {
    return children;
  }

  const normalizedAllowed = allowedRoles.map(normalizeRole);
  if (!normalizedAllowed.includes(userRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
