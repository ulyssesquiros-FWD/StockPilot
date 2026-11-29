export const ROUTES = {
  // Public
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/recuperar-contrasena',
  PRIVACY: '/privacidad',
  TERMS: '/terminos',
  NOT_FOUND: '/404',

  // Core Private
  DASHBOARD: '/dashboard',
  PRODUCTS: '/productos',
  PRODUCT_NEW: '/productos/nuevo',
  PRODUCT_DETAIL: '/productos/:id',
  PRODUCT_EDIT: '/productos/:id/editar',
  SCANNER: '/escanear',
  INVENTORY: '/inventario',
  CATEGORIES: '/categorias',
  MOVEMENTS: '/movimientos',
  SUPPLIERS: '/proveedores',
  REPLENISHMENT: '/ordenes-reposicion',
  ALERTS: '/alertas',
  REPORTS: '/reportes',

  // IA
  AI_ASSISTANT: '/asistente-ia',
  AI_AGENTS: '/agentes-ia',
  AI_AGENT_DETAIL: '/agentes-ia/:code',

  // Integrations
  INTEGRATIONS: '/integraciones',
  INTEGRATIONS_BCCR: '/integraciones/bccr',
  INTEGRATIONS_OFF: '/integraciones/open-food-facts',

  // IoT Smart Warehouse
  SMART_WAREHOUSE: '/bodega-inteligente',
  IOT_DEVICES: '/bodega-inteligente/dispositivos',
  IOT_EVENTS: '/bodega-inteligente/eventos',
  IOT_CALIBRATION: '/bodega-inteligente/calibracion',

  // Admin & Governance
  USERS: '/usuarios',
  SETTINGS: '/configuracion',
  PROFILE: '/perfil',
  ACCOUNT_DELETION: '/eliminar-cuenta'
};

export default ROUTES;
