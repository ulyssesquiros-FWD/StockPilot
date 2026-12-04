export const FEATURE_DOMAINS = Object.freeze({
  auth: ['LoginPage', 'RegisterPage', 'ForgotPasswordPage', 'ResetPasswordPage', 'AcceptInvitationPage'],
  dashboard: ['DashboardPage'],
  products: ['ProductsListPage', 'ProductDetailPage', 'ProductFormPage'],
  categories: ['CategoriesPage'],
  inventory: ['InventoryPage', 'ScannerPage'],
  movements: ['MovementsPage'],
  suppliers: ['SuppliersPage', 'ReplenishmentOrdersPage'],
  alerts: ['AlertsPage'],
  reports: ['ReportsPage'],
  iot: ['SmartWarehousePage', 'IoTDevicesPage', 'IoTEventReviewPage', 'SensorCalibrationPage'],
  ai: ['AIAssistantPage', 'AIAgentsCenterPage', 'AIAgentDetailPage'],
  integrations: ['IntegrationsCenterPage', 'BccrExchangePage', 'OpenFoodFactsPage'],
  users: ['UsersPage'],
  settings: ['SettingsPage'],
  governance: ['UserProfilePage', 'PrivacyPolicyPage', 'TermsConditionsPage', 'AccountDeletionPage']
});
