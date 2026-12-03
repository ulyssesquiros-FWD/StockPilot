# Matriz de Trazabilidad Visual — 44 Mockups de StockPilot

> Referencia: Catálogo oficial de 44 pantallas adjunto (`StockPilot_Todos_los_Mockups.pdf`) y Anteproyecto v2.0 Anexo A.  
> **Nota transparente de estado QA v1.1:** Todas las 44 pantallas están **Implementadas** y verificadas a nivel de rutas React, componentes, reglas CSS responsive (`375px` / `768px` / `1280px+`), preservación de logos originales, `vite build`, `oxlint` (0 errores) y pruebas RTL/Jest (`src/tests/`). Debido a que Chrome DevTools remoto (`DevToolsActivePort`) no estuvo habilitado en el entorno de ejecución local, **ninguna pantalla se declara `Validado visualmente` en navegador real**; esa verificación visual final en vivo queda explícitamente abierta para revisión del usuario.

| # | Referencia oficial | Módulo | Ruta React | Componente principal | Estado | Breakpoints CSS (`375/768/1280+`) | Observaciones |
|---|---|---|---|---|---|---|---|
| 01 | `01_dashboard.png` | Dashboard | `/dashboard` | `DashboardPage` (vista Admin) | Implementado | Responsive completo | 4 KPIs, serie Entradas/Salidas, estado inventario, accesos rápidos |
| 02 | `02_catalogo_productos.png` | Productos | `/productos` | `ProductsListPage` | Implementado | Tabla desktop + cards móviles | Filtros Todos/En stock/Stock bajo/Agotados + baja lógica |
| 03 | `03_escaneo_qr_codigo.png` | Escáner | `/escanear` | `ScannerPage` | Implementado | Visor adaptable + touch | Cámara (`BarcodeDetector`) + manual + confirmación humana |
| 04 | `04_detalle_producto.png` | Productos | `/productos/:id` | `ProductDetailPage` | Implementado | Responsive + `@media print` | Ficha técnica, `QrCodeSvg` imprimible, nota de privacidad, Kardex |
| 05 | `05_movimientos.png` | Movimientos | `/movimientos` | `MovementsPage` | Implementado | Tabla scrollable + modales | Kardex + `BulkMovementsModal` + `ImportMovementsModal` preservados |
| 06 | `06_alertas.png` | Alertas | `/alertas` | `AlertsPage` | Implementado | 3 KPIs + pestañas | Críticas, stock bajo, pendientes IoT + Activas/Resueltas |
| 07 | `07_reportes_analitica.png` | Reportes | `/reportes` | `ReportsPage` | Implementado | Responsive grid | 4 KPIs, barras diarias, top productos, categorías, PDF/Excel/CSV |
| 08 | `08_asistente_ia.png` | IA | `/asistente-ia` | `AIAssistantPage` | Implementado | Split chat + sugerencias | Conectado a `AG-01` vía backend con protección PII |
| 09 | `09_bodega_inteligente.png` | Bodega Inteligente | `/bodega-inteligente` | `SmartWarehousePage` | Implementado | Grid adaptable | Mapa estantería (`A-101..C-301`), lecturas y simulación ESP32 |
| 10 | `10_dispositivos_iot.png` | Bodega Inteligente | `/bodega-inteligente/dispositivos` | `IoTDevicesPage` | Implementado | Tabla + modal | Registro ESP32 + HX711 y entrega única de `X-Device-Key` |
| 11 | `11_revision_eventos.png` | Bodega Inteligente | `/bodega-inteligente/eventos` | `IoTEventReviewPage` | Implementado | Cards responsive | Evidencia visual, delta kg, acceso `AG-07`, Aprobar/Rechazar |
| 12 | `12_calibracion_sensores.png` | Bodega Inteligente | `/bodega-inteligente/calibracion` | `SensorCalibrationPage` | Implementado | Split form + criterios | Peso patrón, peso unitario, umbral mínimo y validaciones |
| 13 | `13_login.png` | Autenticación | `/login` | `LoginPage` + `AuthLayout` | Implementado | Split Navy/White + móvil | JWT + accesos demo por rol |
| 14 | `14_registro_empresa.png` | Autenticación | `/register` | `RegisterPage` + `AuthLayout` | Implementado | Split Navy/White + móvil | Alta de empresa + admin + aceptación legal obligatoria |
| 15 | `15_recuperar_contrasena.png` | Autenticación | `/recuperar-contrasena` | `ForgotPasswordPage` | Implementado | Split Navy/White + móvil | Solicitud de token y restablecimiento seguro |
| 16 | `16_dashboard_encargado.png` | Dashboard | `/dashboard` | `DashboardPage` (`manager`) | Implementado | Responsive 2x2 KPIs | Stock bajo, agotados, movimientos hoy, IoT pendientes |
| 17 | `17_dashboard_operador.png` | Dashboard | `/dashboard` | `DashboardPage` (`operator`) | Implementado | Responsive 2x2 KPIs | Escaneos, operaciones rápidas, reglas sin saldo negativo |
| 18 | `18_dashboard_compras.png` | Dashboard | `/dashboard` | `DashboardPage` (`purchasing`) | Implementado | Responsive 2x2 KPIs | Órdenes abiertas, reposición, consulta `AG-03` |
| 19 | `19_dashboard_auditor.png` | Dashboard | `/dashboard` | `DashboardPage` (`auditor`) | Implementado | Responsive 2x2 KPIs | Solo lectura: bitácora `audit_logs`, ejecuciones IA y export CSV |
| 20 | `20_inventario_existencias.png` | Inventario | `/inventario` | `InventoryPage` | Implementado | Split tabla + ubicaciones | Saldos por ubicación + creación de ubicaciones |
| 21 | `21_categorias.png` | Categorías | `/categorias` | `CategoriesPage` | Implementado | Split tabla + detalle | Categorías + panel lateral detalle + modal |
| 22 | `22_proveedores.png` | Proveedores | `/proveedores` | `SuppliersPage` | Implementado | Split tabla + ficha rápida | Directorio, plazos de entrega, cumplimiento y vínculo órdenes |
| 23 | `23_usuarios_roles.png` | Administración | `/usuarios` | `UsersPage` | Implementado | Split tabla + matriz | CRUD usuarios + matriz visual de 5 roles |
| 24 | `24_configuracion.png` | Configuración | `/configuracion` | `SettingsPage` | Implementado | 3 KPIs + split form | Empresa, moneda, zona horaria y enlaces gobernanza |
| 25 | `25_ordenes_reposicion.png` | Reposición | `/ordenes-reposicion` | `ReplenishmentOrdersPage` | Implementado | Split tabla + control | Aprobación humana, recepción atómica y panel IA no autónoma |
| 26 | `26_centro_integraciones.png` | Integraciones | `/integraciones` | `IntegrationsCenterPage` | Implementado | 3 tarjetas + bitácora | BCCR, Open Food Facts, Proveedor IA + `external_api_logs` |
| 27 | `27_api_bccr_tipo_cambio.png` | Integraciones | `/integraciones/bccr` | `BccrExchangePage` | Implementado | 3 KPIs + calculadora | Compra/Venta 317/318, caché TTL, actualización y conversor |
| 28 | `28_api_open_food_facts.png` | Integraciones | `/integraciones/open-food-facts` | `OpenFoodFactsPage` | Implementado | Split búsqueda + preview | Vista previa + badge `CONFIRMAR ANTES DE GUARDAR` + prefill |
| 29 | `29_centro_agentes_ia.png` | Centro de IA | `/agentes-ia` | `AIAgentsCenterPage` | Implementado | Grid 2x4 + historial | Catálogo 8 agentes (`AG-01`..`AG-08`) + `ai_agent_runs` |
| 30 | `30_agente_01_asistente_de_inventario.png` | Centro de IA | `/agentes-ia/AG-01` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-01` con fallback SQL |
| 31 | `31_agente_02_analista_de_inventario.png` | Centro de IA | `/agentes-ia/AG-02` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-02` alertas y stock crítico |
| 32 | `32_agente_03_reposición_inteligente.png` | Centro de IA | `/agentes-ia/AG-03` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión `AG-03` + botón borrador en `/ordenes-reposicion` |
| 33 | `33_agente_04_clasificador_de_productos.png` | Centro de IA | `/agentes-ia/AG-04` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-04` clasificador de productos y completitud de catálogo |
| 34 | `34_agente_05_analista_de_proveedores.png` | Centro de IA | `/agentes-ia/AG-05` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-05` análisis de proveedores y plazos de entrega |
| 35 | `35_agente_06_detector_de_anomalías.png` | Centro de IA | `/agentes-ia/AG-06` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-06` anomalías operativas |
| 36 | `36_agente_07_analista_de_bodega_inteligente.png` | Centro de IA | `/agentes-ia/AG-07` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-07` bodega inteligente IoT |
| 37 | `37_agente_08_asistente_de_gobernanza.png` | Centro de IA | `/agentes-ia/AG-08` | `AIAgentDetailPage` | Implementado | Split sesión + trazabilidad | Sesión auditable `AG-08` gobernanza y calidad |
| 38 | `38_perfil_usuario.png` | Gobernanza / Perfil | `/perfil` | `UserProfilePage` | Implementado | Split perfil + sesiones | Edición datos, contraseña, JWT `jti`, consentimientos, baja |
| 39 | `39_politica_privacidad.png` | Gobernanza | `/privacidad` | `PrivacyPolicyPage` | Implementado | Público + autenticado | Borrador v1.0 Ley 8968 + botón constancia consentimiento |
| 40 | `40_terminos_condiciones.png` | Gobernanza | `/terminos` | `TermsConditionsPage` | Implementado | Público + autenticado | Borrador v1.0 + aceptación con trazabilidad |
| 41 | `41_eliminacion_cuenta.png` | Gobernanza | `/eliminar-cuenta` | `AccountDeletionPage` | Implementado | Tracker 5 etapas + split | 3 casillas + contraseña + anonimización PII admin |
| 42 | `42_movil_dashboard.png` | Móvil (`375px`) | `/dashboard` | `DashboardLayout` + `DashboardPage` | Implementado | `@media (max-width: 768px/390px)` | Barra superior Navy, KPIs 2x2 y barra inferior 4 pestañas |
| 43 | `43_movil_catalogo.png` | Móvil (`375px`) | `/productos` | `ProductsListPage` | Implementado | `.mobile-card-list` | Tarjetas móviles con SKU, stock y estado |
| 44 | `44_movil_escaneo.png` | Móvil (`375px`) | `/escanear` | `ScannerPage` | Implementado | Apilado táctil móvil | Visor oscuro móvil + fallback manual + confirmar |
