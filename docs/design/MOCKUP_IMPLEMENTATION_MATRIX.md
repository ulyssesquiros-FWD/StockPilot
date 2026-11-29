# Matriz de Trazabilidad Visual — 44 Mockups de StockPilot

> Referencia: Catálogo de 44 mockups individuales (`StockPilot · Catálogo de mockups`) y Anteproyecto v2.0 Anexo A.  
> Nota: Los PNG individuales no se encuentran físicamente en el directorio del workspace; se contrastó el diseño contra las 44 pantallas incluidas en el catálogo PDF adjunto al proyecto.

| # | Archivo de referencia | Módulo | Ruta React | Componente principal | Estado | Validación visual | Prueba responsive | Observaciones |
|---|---|---|---|---|---|---|---|---|
| 01 | `01_dashboard.png` | Dashboard | `/dashboard` | `DashboardPage` (vista Admin) | Pendiente | Pendiente | Pendiente | KPIs, serie 30 días, dona disponibilidad, accesos rápidos |
| 02 | `02_catalogo_productos.png` | Productos | `/productos` | `ProductsListPage` | En desarrollo | Pendiente | Pendiente | Filtros rápidos Todos/En stock/Stock bajo/Agotados + tabla |
| 03 | `03_escaneo_qr_codigo.png` | Escáner | `/escanear` | `ScannerPage` | Pendiente | Pendiente | Pendiente | Cámara web + fallback manual + confirmación movimiento |
| 04 | `04_detalle_producto.png` | Productos | `/productos/:id` | `ProductDetailPage` | En desarrollo | Pendiente | Pendiente | Ficha, identificación QR/barras, imprimir QR, últimos movimientos |
| 05 | `05_movimientos.png` | Movimientos | `/movimientos` | `MovementsPage` | En desarrollo | Pendiente | Pendiente | Kardex auditable + carga masiva + importación Excel/CSV |
| 06 | `06_alertas.png` | Alertas | `/alertas` | `AlertsPage` | En desarrollo | Pendiente | Pendiente | 3 tarjetas resumen + pestañas Activas/Historial + acciones |
| 07 | `07_reportes_analitica.png` | Reportes | `/reportes` | `ReportsPage` | En desarrollo | Pendiente | Pendiente | Resumen periodo, barras por día, top productos, PDF/Excel |
| 08 | `08_asistente_ia.png` | IA | `/asistente-ia` | `AIAssistantPage` | En desarrollo | Pendiente | Pendiente | Chat contextual + panel derecho consultas sugeridas |
| 09 | `09_bodega_inteligente.png` | Bodega Inteligente | `/bodega-inteligente` | `SmartWarehousePage` | Pendiente | Pendiente | Pendiente | Mapa estantería A-101..A-303, estado ubicaciones, lecturas |
| 10 | `10_dispositivos_iot.png` | Bodega Inteligente | `/bodega-inteligente/dispositivos` | `IoTDevicesPage` | Pendiente | Pendiente | Pendiente | Lista ESP32, cámara, HX711, estado conexión, registro |
| 11 | `11_revision_eventos.png` | Bodega Inteligente | `/bodega-inteligente/eventos` | `IoTEventReviewPage` | Pendiente | Pendiente | Pendiente | Evidencia cámara + variación peso + Aprobar/Rechazar/Revisar |
| 12 | `12_calibracion_sensores.png` | Bodega Inteligente | `/bodega-inteligente/calibracion` | `SensorCalibrationPage` | Pendiente | Pendiente | Pendiente | Formulario calibración + prueba lecturas + criterios |
| 13 | `13_login.png` | Autenticación | `/login` | `LoginPage` | En desarrollo | Pendiente | Pendiente | Split-screen Navy/White fiel a marca |
| 14 | `14_registro_empresa.png` | Autenticación | `/register` | `RegisterPage` | En desarrollo | Pendiente | Pendiente | Alta de empresa + primer administrador + aceptación legal |
| 15 | `15_recuperar_contrasena.png` | Autenticación | `/recuperar-contrasena` | `ForgotPasswordPage` | Pendiente | Pendiente | Pendiente | Flujo solicitud y restablecimiento de contraseña |
| 16 | `16_dashboard_encargado.png` | Dashboard | `/dashboard` | `DashboardManagerView` | Pendiente | Pendiente | Pendiente | KPIs operación, tareas prioritarias, accesos rápidos |
| 17 | `17_dashboard_operador.png` | Dashboard | `/dashboard` | `DashboardOperatorView` | Pendiente | Pendiente | Pendiente | Tareas asignadas, operaciones rápidas, reglas de operación |
| 18 | `18_dashboard_compras.png` | Dashboard | `/dashboard` | `DashboardPurchasingView` | Pendiente | Pendiente | Pendiente | Reposición, proveedores, aprobaciones pendientes |
| 19 | `19_dashboard_auditor.png` | Dashboard | `/dashboard` | `DashboardAuditorView` | Pendiente | Pendiente | Pendiente | Solo lectura: bitácoras, IA, integraciones, bajas |
| 20 | `20_inventario_existencias.png` | Inventario | `/inventario` | `InventoryPage` | En desarrollo | Pendiente | Pendiente | Saldos por producto y ubicación + resumen por zona |
| 21 | `21_categorias.png` | Categorías | `/categorias` | `CategoriesPage` | En desarrollo | Pendiente | Pendiente | Tabla de categorías + panel lateral jerarquía/validación |
| 22 | `22_proveedores.png` | Proveedores | `/proveedores` | `SuppliersPage` | En desarrollo | Pendiente | Pendiente | Directorio, plazos estimados, ficha rápida lateral |
| 23 | `23_usuarios_roles.png` | Administración | `/usuarios` | `UsersPage` | En desarrollo | Pendiente | Pendiente | Tabla usuarios + panel derecho matriz de permisos 5 roles |
| 24 | `24_configuracion.png` | Configuración | `/configuracion` | `SettingsPage` | En desarrollo | Pendiente | Pendiente | Tarjetas Empresa/Zona/Seguridad + tabla ajustes + preferencias |
| 25 | `25_ordenes_reposicion.png` | Reposición | `/ordenes-reposicion` | `ReplenishmentOrdersPage` | Pendiente | Pendiente | Pendiente | Sugerencias IA, órdenes abiertas, control de aprobación humana |
| 26 | `26_centro_integraciones.png` | Integraciones | `/integraciones` | `IntegrationsCenterPage` | Pendiente | Pendiente | Pendiente | Tarjetas BCCR, Open Food Facts, Proveedor IA + tabla controles |
| 27 | `27_api_bccr_tipo_cambio.png` | Integraciones | `/integraciones/bccr` | `BccrExchangePage` | Pendiente | Pendiente | Pendiente | Compra/Venta USD BCCR, fuente, fecha y estado caché/fallo |
| 28 | `28_api_open_food_facts.png` | Integraciones | `/integraciones/open-food-facts` | `OpenFoodFactsPage` | Pendiente | Pendiente | Pendiente | Consulta por barcode, vista previa y confirmación antes de guardar |
| 29 | `29_centro_agentes_ia.png` | Centro de IA | `/agentes-ia` | `AIAgentsCenterPage` | Pendiente | Pendiente | Pendiente | Catálogo de los 8 agentes (01–08) con accesos y permisos |
| 30 | `30_agente_01_asistente_de_inventario.png` | Centro de IA | `/agentes-ia/AG-01` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-01 + panel trazabilidad y protección |
| 31 | `31_agente_02_analista_de_inventario.png` | Centro de IA | `/agentes-ia/AG-02` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-02 + análisis de rotación y cobertura |
| 32 | `32_agente_03_reposición_inteligente.png` | Centro de IA | `/agentes-ia/AG-03` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-03 + propuestas sujetas a aprobación |
| 33 | `33_agente_04_clasificador_de_productos.png` | Centro de IA | `/agentes-ia/AG-04` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-04 + sugerencia categoría/atributos |
| 34 | `34_agente_05_analista_de_proveedores.png` | Centro de IA | `/agentes-ia/AG-05` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-05 + comparativa de proveedores |
| 35 | `35_agente_06_detector_de_anomalías.png` | Centro de IA | `/agentes-ia/AG-06` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-06 + evidencia de movimientos inusuales |
| 36 | `36_agente_07_analista_de_bodega_inteligente.png` | Centro de IA | `/agentes-ia/AG-07` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-07 + análisis eventos cámara/peso |
| 37 | `37_agente_08_asistente_de_gobernanza.png` | Centro de IA | `/agentes-ia/AG-08` | `AIAgentDetailPage` | Pendiente | Pendiente | Pendiente | Sesión de trabajo AG-08 + políticas y derechos Ley 8968 |
| 38 | `38_perfil_usuario.png` | Gobernanza / Perfil | `/perfil` | `UserProfilePage` | Pendiente | Pendiente | Pendiente | Datos usuario + accesos a contraseña, sesiones, privacidad y baja |
| 39 | `39_politica_privacidad.png` | Gobernanza | `/privacidad` | `PrivacyPolicyPage` | Pendiente | Pendiente | Pendiente | Versión borrador 1.0, finalidad, terceros, derechos, descarga |
| 40 | `40_terminos_condiciones.png` | Gobernanza | `/terminos` | `TermsConditionsPage` | Pendiente | Pendiente | Pendiente | Versión borrador 1.0, responsabilidades, IA y aceptación |
| 41 | `41_eliminacion_cuenta.png` | Gobernanza | `/eliminar-cuenta` | `AccountDeletionPage` | Pendiente | Pendiente | Pendiente | Confirmaciones, verificación identidad y tracker 5 etapas |
| 42 | `42_movil_dashboard.png` | Móvil (375px) | `/dashboard` | `DashboardPage` + `MobileNavigation` | Pendiente | Pendiente | Pendiente | Header Navy compacto, 4 tarjetas KPI 2x2, barra inferior |
| 43 | `43_movil_catalogo.png` | Móvil (375px) | `/productos` | `ProductsListPage` + `MobileNavigation` | Pendiente | Pendiente | Pendiente | Lista en tarjetas móviles con SKU, ubicación y badge stock |
| 44 | `44_movil_escaneo.png` | Móvil (375px) | `/escanear` | `ScannerPage` + `MobileNavigation` | Pendiente | Pendiente | Pendiente | Visor oscuro móvil + línea escáner + botón Activar cámara |
