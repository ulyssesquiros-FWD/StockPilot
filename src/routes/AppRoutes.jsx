import React from 'react';
import { Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import { useAuth } from '../context/AuthContext';

// Layouts
import AuthLayout from '../layouts/AuthLayout';
import DashboardLayout from '../layouts/DashboardLayout';

// Public & Auth Pages
import HomePage from '../pages/home/HomePage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';

// Core SaaS Pages
import DashboardPage from '../pages/dashboard/DashboardPage';
import ProductsListPage from '../pages/products/ProductsListPage';
import ProductDetailPage from '../pages/products/ProductDetailPage';
import ProductFormPage from '../pages/products/ProductFormPage';
import ScannerPage from '../pages/scanner/ScannerPage';
import CategoriesPage from '../pages/categories/CategoriesPage';
import InventoryPage from '../pages/inventory/InventoryPage';
import MovementsPage from '../pages/movements/MovementsPage';
import SuppliersPage from '../pages/suppliers/SuppliersPage';
import ReplenishmentOrdersPage from '../pages/suppliers/ReplenishmentOrdersPage';
import AlertsPage from '../pages/alerts/AlertsPage';
import ReportsPage from '../pages/reports/ReportsPage';

// AI & Integrations Pages
import AIAssistantPage from '../pages/ai/AIAssistantPage';
import AIAgentsCenterPage from '../pages/ai/AIAgentsCenterPage';
import AIAgentDetailPage from '../pages/ai/AIAgentDetailPage';
import IntegrationsCenterPage from '../pages/integrations/IntegrationsCenterPage';
import BccrExchangePage from '../pages/integrations/BccrExchangePage';
import OpenFoodFactsPage from '../pages/integrations/OpenFoodFactsPage';

// IoT Smart Warehouse Pages
import SmartWarehousePage from '../pages/iot/SmartWarehousePage';
import IoTDevicesPage from '../pages/iot/IoTDevicesPage';
import IoTEventReviewPage from '../pages/iot/IoTEventReviewPage';
import SensorCalibrationPage from '../pages/iot/SensorCalibrationPage';

// Admin & Governance Pages
import UsersPage from '../pages/users/UsersPage';
import SettingsPage from '../pages/settings/SettingsPage';
import UserProfilePage from '../pages/governance/UserProfilePage';
import PrivacyPolicyPage from '../pages/governance/PrivacyPolicyPage';
import TermsConditionsPage from '../pages/governance/TermsConditionsPage';
import AccountDeletionPage from '../pages/governance/AccountDeletionPage';
import NotFoundPage from '../pages/NotFoundPage';

export default function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      {/* Public Home */}
      <Route path="/" element={<HomePage />} />

      {/* Public Split Auth Layout (Mockups 13, 14, 15) */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/recuperar-contrasena" element={<ForgotPasswordPage />} />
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
            <DashboardLayout />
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
  );
}
