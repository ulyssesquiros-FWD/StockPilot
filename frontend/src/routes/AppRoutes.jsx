import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import PublicOnlyRoute from './PublicOnlyRoute';
import CompanyProtectedRoute from './CompanyProtectedRoute';
import { useAuth } from '../context/AuthContext';
import LoadingState from '../components/ui/LoadingState';

// Layouts (kept eager to prevent layout shell flicker)
import AuthLayout from '../layouts/AuthLayout';
import DashboardLayout from '../layouts/DashboardLayout';

// Public & Auth Pages (route-level code splitting)
const HomePage = lazy(() => import('../pages/home/HomePage'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const AcceptInvitationPage = lazy(() => import('../pages/auth/AcceptInvitationPage'));

// Core SaaS Pages
const DashboardPage = lazy(() => import('../pages/dashboard/DashboardPage'));
const ProductsListPage = lazy(() => import('../pages/products/ProductsListPage'));
const ProductDetailPage = lazy(() => import('../pages/products/ProductDetailPage'));
const ProductFormPage = lazy(() => import('../pages/products/ProductFormPage'));
const ScannerPage = lazy(() => import('../pages/scanner/ScannerPage'));
const CategoriesPage = lazy(() => import('../pages/categories/CategoriesPage'));
const InventoryPage = lazy(() => import('../pages/inventory/InventoryPage'));
const MovementsPage = lazy(() => import('../pages/movements/MovementsPage'));
const SuppliersPage = lazy(() => import('../pages/suppliers/SuppliersPage'));
const ReplenishmentOrdersPage = lazy(() => import('../pages/suppliers/ReplenishmentOrdersPage'));
const AlertsPage = lazy(() => import('../pages/alerts/AlertsPage'));
const ReportsPage = lazy(() => import('../pages/reports/ReportsPage'));

// AI & Integrations Pages
const AIAssistantPage = lazy(() => import('../pages/ai/AIAssistantPage'));
const AIAgentsCenterPage = lazy(() => import('../pages/ai/AIAgentsCenterPage'));
const AIUsageCostPage = lazy(() => import('../pages/ai/AIUsageCostPage'));
const AIAgentDetailPage = lazy(() => import('../pages/ai/AIAgentDetailPage'));
const IntegrationsCenterPage = lazy(() => import('../pages/integrations/IntegrationsCenterPage'));
const BccrExchangePage = lazy(() => import('../pages/integrations/BccrExchangePage'));
const OpenFoodFactsPage = lazy(() => import('../pages/integrations/OpenFoodFactsPage'));

// IoT Smart Warehouse Pages
const SmartWarehousePage = lazy(() => import('../pages/iot/SmartWarehousePage'));
const IoTDevicesPage = lazy(() => import('../pages/iot/IoTDevicesPage'));
const IoTEventReviewPage = lazy(() => import('../pages/iot/IoTEventReviewPage'));
const SensorCalibrationPage = lazy(() => import('../pages/iot/SensorCalibrationPage'));

// Admin & Governance Pages
const UsersPage = lazy(() => import('../pages/users/UsersPage'));
const SettingsPage = lazy(() => import('../pages/settings/SettingsPage'));
const UserProfilePage = lazy(() => import('../pages/governance/UserProfilePage'));
const PrivacyPolicyPage = lazy(() => import('../pages/governance/PrivacyPolicyPage'));
const TermsConditionsPage = lazy(() => import('../pages/governance/TermsConditionsPage'));
const AccountDeletionPage = lazy(() => import('../pages/governance/AccountDeletionPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

export default function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Suspense fallback={<LoadingState message="Cargando vista de StockPilot..." />}>
      <Routes>
      {/* Public Home */}
      <Route path="/" element={<HomePage />} />

      {/* Public Split Auth Layout (Mockups 13, 14, 15) */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
        <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
        <Route path="/recuperar-contrasena" element={<PublicOnlyRoute><ForgotPasswordPage /></PublicOnlyRoute>} />
        <Route path="/restablecer-contrasena" element={<ResetPasswordPage />} />
        <Route path="/aceptar-invitacion" element={<AcceptInvitationPage />} />
      </Route>

      {/* Dual Public/Private Legal Pages (Mockups 39, 40) */}
      {!isAuthenticated && (
        <>
          <Route path="/privacidad" element={<PrivacyPolicyPage />} />
          <Route path="/terminos" element={<TermsConditionsPage />} />
        </>
      )}

      {/* Protected SaaS Application */}
      <Route
        element={
          <ProtectedRoute>
            <CompanyProtectedRoute>
              <DashboardLayout />
            </CompanyProtectedRoute>
          </ProtectedRoute>
        }
      >
        <Route path="/privacidad" element={<PrivacyPolicyPage />} />
        <Route path="/terminos" element={<TermsConditionsPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />

        {/* Catalog & Scanner */}
        <Route path="/productos" element={<ProductsListPage />} />
        <Route
          path="/productos/nuevo"
          element={
            <RoleRoute allowedRoles={['admin', 'manager']}>
              <ProductFormPage />
            </RoleRoute>
          }
        />
        <Route path="/productos/:id" element={<ProductDetailPage />} />
        <Route
          path="/productos/:id/editar"
          element={
            <RoleRoute allowedRoles={['admin', 'manager']}>
              <ProductFormPage />
            </RoleRoute>
          }
        />
        <Route
          path="/escanear"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'operator', 'employee']}>
              <ScannerPage />
            </RoleRoute>
          }
        />

        <Route path="/inventario" element={<InventoryPage />} />
        <Route
          path="/categorias"
          element={
            <RoleRoute allowedRoles={['admin', 'manager']}>
              <CategoriesPage />
            </RoleRoute>
          }
        />
        <Route path="/movimientos" element={<MovementsPage />} />

        {/* Suppliers & Replenishment */}
        <Route
          path="/proveedores"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'purchasing']}>
              <SuppliersPage />
            </RoleRoute>
          }
        />
        <Route
          path="/ordenes-reposicion"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'purchasing', 'auditor']}>
              <ReplenishmentOrdersPage />
            </RoleRoute>
          }
        />

        <Route path="/alertas" element={<AlertsPage />} />
        <Route
          path="/reportes"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'purchasing', 'auditor']}>
              <ReportsPage />
            </RoleRoute>
          }
        />

        {/* AI Agents Center */}
        <Route path="/asistente-ia" element={<AIAssistantPage />} />
        <Route path="/agentes-ia" element={<AIAgentsCenterPage />} />
        <Route path="/agentes-ia/consumo" element={<AIUsageCostPage />} />
        <Route path="/agentes-ia/:code" element={<AIAgentDetailPage />} />

        {/* External Integrations */}
        <Route
          path="/integraciones"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'purchasing', 'auditor']}>
              <IntegrationsCenterPage />
            </RoleRoute>
          }
        />
        <Route
          path="/integraciones/bccr"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'purchasing', 'auditor']}>
              <BccrExchangePage />
            </RoleRoute>
          }
        />
        <Route
          path="/integraciones/open-food-facts"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'purchasing']}>
              <OpenFoodFactsPage />
            </RoleRoute>
          }
        />

        {/* IoT Smart Warehouse */}
        <Route
          path="/bodega-inteligente"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'operator', 'employee', 'auditor']}>
              <SmartWarehousePage />
            </RoleRoute>
          }
        />
        <Route
          path="/bodega-inteligente/dispositivos"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'auditor']}>
              <IoTDevicesPage />
            </RoleRoute>
          }
        />
        <Route
          path="/bodega-inteligente/eventos"
          element={
            <RoleRoute allowedRoles={['admin', 'manager', 'operator', 'employee', 'auditor']}>
              <IoTEventReviewPage />
            </RoleRoute>
          }
        />
        <Route
          path="/bodega-inteligente/calibracion"
          element={
            <RoleRoute allowedRoles={['admin', 'manager']}>
              <SensorCalibrationPage />
            </RoleRoute>
          }
        />

        {/* Administration & Governance */}
        <Route
          path="/usuarios"
          element={
            <RoleRoute allowedRoles={['admin']}>
              <UsersPage />
            </RoleRoute>
          }
        />
        <Route path="/configuracion" element={<SettingsPage />} />
        <Route path="/perfil" element={<UserProfilePage />} />
        <Route path="/eliminar-cuenta" element={<AccountDeletionPage />} />
      </Route>

      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  );
}
