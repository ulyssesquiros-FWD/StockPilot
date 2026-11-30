# Auditoría Técnica del Estado Actual — StockPilot

**Fecha de auditoría:** 2026-11-28  
**Repositorio:** `https://github.com/ulyssesquiros-FWD/StockPilot`  
**Rama base inspeccionada:** `main` (`a7d7970`) + cambios locales preservados en `develop` (`feature/preserve-local-enhancements`)

---

## 1. Resumen Ejecutivo de Inspección

El repositorio actual corresponde a un **proyecto Frontend SPA en React 19 + Vite 8** respaldado únicamente por un servidor simulado `json-server` (`db.json`, puerto `3001`) y tres flujos experimentales de n8n (`n8n/01-registro-usuario.json`, `n8n/02-alerta-stock-bajo.json`, `n8n/03-asistente-ia.json`).

**No existe ningún backend propio (Node.js/Express), ni base de datos relacional MySQL, ni capa de seguridad real (bcrypt/JWT/RBAC servidor/multiempresa), ni módulo IoT, ni gobernanza Ley N.° 8968.**

### Verificación de recursos visuales en el directorio
- Los archivos físicos `StockPilot_Todos_los_Mockups.pdf`, `StockPilot_Mockups_Individuales_Completos.zip`, `StockPilot_Libro_de_Marca_y_Mockups_Final.pdf`, `Anteproyecto_StockPilot_Completo.pdf` y la carpeta `stockpilot_mockups/` **no se encuentran guardados dentro del workspace `c:\Users\dell5\UQV\StockPilot`**.
- Sin embargo, el catálogo completo de **44 mockups individuales** y el **Anteproyecto Completo v2.0** fueron provistos directamente en la sesión para guiar con fidelidad la reconstrucción. Se recomienda archivar los PNGs/PDFs originales en una carpeta de referencia si el equipo lo requiere para entrega académica.

---

## 2. Estado Real por Módulo

| Módulo | Archivos actuales | Estado real | Brechas y deuda técnica |
|---|---|---|---|
| **Backend / API** | Ninguno (`json-server` sobre `db.json`) | **Inexistente** | Todo el almacenamiento es un archivo JSON plano sin transacciones, sin claves foráneas, sin control de concurrencia y sin autenticación en servidor. |
| **Autenticación y Roles** | `src/services/authService.js`, `src/context/AuthContext.jsx`, `src/utils/permissions.js`, `LoginPage.jsx`, `RegisterPage.jsx` | **Simulado / Inseguro** | Contraseñas en texto plano en `db.json`. Token simulado `demo-token-${id}-${ts}`. Solo 3 roles (`admin`, `manager`, `employee`); faltan `operator`, `purchasing` y `auditor`. Falta recuperación de contraseña y aceptación legal. |
| **Multiempresa (Multi-tenant)** | `businessName` como string informativo en `users` | **Inexistente** | No existe entidad `businesses`, tabla `business_user_roles` ni aislamiento por `business_id`. Todas las consultas retornan todo el JSON global. |
| **Dashboard** | `src/pages/dashboard/DashboardPage.jsx`, `src/hooks/useInventory.js`, `src/services/inventoryService.js` | **Parcial (Frontend)** | Calcula KPIs en navegador descargando todas las tablas de JSON Server. Falta endpoint real por rol y vistas especializadas para Encargado, Operador, Compras y Auditor (Mockups 16–19). |
| **Productos y Categorías** | `ProductsListPage.jsx`, `ProductDetailPage.jsx`, `ProductFormPage.jsx`, `CategoriesPage.jsx`, `skuTaxonomy.js` | **Funcional sobre mock** | Buen catálogo, taxonomía SKU y filtros, pero sin baja lógica real en MySQL, sin QR impreso fiel al Mockup 04, sin código de barras/QR integrado con tabla de ubicaciones. |
| **Inventario y Ubicaciones** | `InventoryPage.jsx` | **Básico** | `location` es un texto libre en el producto (`products`). No existen entidades `locations` ni `inventory_balances` por compartimento/estante/bodega. |
| **Movimientos y Kardex** | `movementService.js`, `MovementsPage.jsx`, `BulkMovementsModal.jsx`, `ImportMovementsModal.jsx`, `ProductSearchSelector.jsx` | **Riesgo de integridad** | `movementService.create()` hace `PATCH /products/:id` y luego `POST /movements` sin transacción atómica, sin `stock_before`/`stock_after`, sin `idempotency_key` y vulnerable a condiciones de carrera. Los modales de carga masiva e importación Excel/CSV son reutilizables y deben conservarse. |
| **Escáner QR / Código** | No existe pantalla dedicada | **Inexistente** | Falta `/escanear` (Mockups 03 y 44) con cámara web, fallback manual y confirmación explícita de movimiento. |
| **Proveedores y Reposición** | `SuppliersPage.jsx`, `supplierService.js` | **Parcial** | Existe CRUD básico de proveedores; faltan plazos/métricas de desempeño, comparativa y módulo de órdenes de reposición con aprobación humana (Mockup 25). |
| **Alertas y Reportes** | `AlertsPage.jsx`, `alertService.js`, `ReportsPage.jsx`, `reportService.js`, `PdfReportModal.jsx` | **Parcial** | Evalúa stock bajo/agotado desde el cliente y exporta CSV/Excel/PDF local. Faltan alertas de IoT/anomalías/integraciones desde backend y reportes agregados SQL. |
| **IA (8 Agentes)** | `aiService.js`, `useAI.js`, `AIAssistantPage.jsx`, `AIChatWidget.jsx` | **Prototipo único** | Solo existe un asistente general que envía todo el catálogo desde el navegador a n8n o usa `generateLocalIntelligence`. Faltan los 8 agentes (`AG-01` a `AG-08`), minimización PII, adaptador DeepSeek en backend y registro en `ai_agent_runs` (Mockups 29–37). |
| **Integraciones Externas** | `externalService.js` (Open Food Facts), `currencyService.js` (`open.er-api.com`) | **Mal ubicadas (Frontend)** | Se consumen directamente desde el navegador sin logging (`external_api_logs`). Falta integración real de **BCCR** (compra/venta) en backend y el centro de integraciones (Mockups 26–28). |
| **Bodega Inteligente IoT** | Ninguno | **Inexistente** | Faltan tablas `iot_devices`, `sensor_calibrations`, `device_events`, API autenticada de eventos, flujo de revisión humana (Mockups 09–12) y sketch ESP32 + HX711. |
| **Gobernanza (Ley N.° 8968)** | Ninguno | **Inexistente** | Faltan política de privacidad, términos y condiciones versionados, consentimientos, perfil de usuario dedicado, solicitud de eliminación con retención/anonimización y `audit_logs` (Mockups 38–41). |
| **Workflows n8n** | `n8n/01-registro-usuario.json`, `02-alerta-stock-bajo.json`, `03-asistente-ia.json` | **Desalineados** | Apuntan a `localhost:3001` (JSON Server) y no corresponden a los 3 workflows académicos exigidos (`WF-01` stock crítico, `WF-02` resumen BCCR, `WF-03` eliminación de cuenta). |
| **Estilos / Marca** | `src/styles/variables.css`, `globals.css`, `responsive.css` | **Desviado del libro de marca** | Usa `#0B4D9B` / `#0A2E5B` en lugar de la paleta oficial (`Navy #0B1F3A`, `Blue #2563EB`, `Green #10B981`, `Sky #EAF2FF`, `Ink #17263C`, `Muted #64748B`, `Amber #D99122`, `Red #D94848`). |
| **Testing** | 9 suites frontend (`64/64` tests), Jest + RTL | **Solo utilidades/UI básica** | Sin pruebas backend, sin pruebas de API, sin pruebas multiempresa, concurrencia ni IoT. |

---

## 3. Activos Reutilizables Identificados

Se conservarán y adaptarán al nuevo backend y diseño oficial:
- Componentes UI base: `Button`, `Input`, `Select`, `Card`, `KpiCard`, `ChartCard`, `DataTable`, `Modal`, `ConfirmDialog`, `Pagination`, `SearchBar`, `StatusBadge`, `Badge`, `Tabs`, `Avatar`, `Breadcrumbs`, `LoadingState`, `EmptyState`, `ErrorState`.
- Funcionalidades de valor agregadas localmente: `BulkMovementsModal`, `ImportMovementsModal`, `ProductSearchSelector`, `PdfReportModal`, `TaxonomyModal`, `skuTaxonomy.js`, `inventoryCalculations.js`, `formatters.js`, `validators.js`.
- Contextos y accesibilidad: `ThemeContext`, `NotificationContext`, `SettingsContext`, `accessibility.css` (escalado tipográfico y atributos ARIA).

---

## 4. Riesgos Críticos y Estrategia de Reconstrucción

1. **Seguridad y aislamiento**: Migrar inmediatamente autenticación a `bcryptjs` + `JWT`, RBAC de 5 roles en Express y tenant scoping estricto por `req.tenantId` desde el token (nunca desde el payload del cliente).
2. **Integridad de existencias**: Sustituir actualizaciones separadas por transacciones MySQL sobre `inventory_balances` + `inventory_movements` con `idempotency_key` y bloqueo/versionado.
3. **Desacoplamiento de integraciones e IA**: Mover Open Food Facts, BCCR y DeepSeek al backend, registrando trazabilidad en `external_api_logs` y `ai_agent_runs` sin exponer credenciales.
4. **Cobertura visual completa**: Implementar las 44 vistas del catálogo respetando composición, colores y responsive (`375px`, `768px`, `1280px+`) bajo flujo estricto de ramas `feature/* -> develop -> release/v1.0.0 -> main`.
