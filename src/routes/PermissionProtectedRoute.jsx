import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { normalizeRole, hasGranularPermission } from '../utils/permissions';
import LoadingState from '../components/ui/LoadingState';
import ForbiddenState from '../components/ui/ForbiddenState';

export default function PermissionProtectedRoute({
  allowedRoles = [],
  requiredPermissions = [],
  children
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingState message="Validando permisos granulares..." />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const userRole = normalizeRole(user.role);
  if (userRole === 'admin') {
    return children;
  }

  if (allowedRoles.length > 0 && !allowedRoles.map(normalizeRole).includes(userRole)) {
    return <ForbiddenState />;
  }

  if (requiredPermissions.length > 0) {
    const ok = requiredPermissions.some((perm) => hasGranularPermission(user, perm));
    if (!ok) {
      return <ForbiddenState />;
    }
  }

  return children;
}
