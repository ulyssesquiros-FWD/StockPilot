# Diccionario de Datos — StockPilot (26 Tablas MySQL / 3FN)

| # | Tabla | Clave Primaria y Únicas | Relaciones FK | Propósito |
|---|---|---|---|---|
| 1 | `businesses` | `id` PK | — | Empresa / tenant y preferencias (`currency`, `timezone`, `settings_json`) |
| 2 | `users` | `id` PK, `email` UNIQUE | — | Cuenta de usuario; almacena únicamente `password_hash` (bcrypt) |
| 3 | `roles` | `id` PK, `code` UNIQUE | — | Los 5 roles: `admin`, `manager`, `operator`, `purchasing`, `auditor` |
| 4 | `permissions` | `id` PK, `code` UNIQUE | — | Permisos atómicos `modulo:accion` |
| 5 | `role_permissions` | `(role_id, permission_id)` PK | `role_id -> roles`, `permission_id -> permissions` | Matriz N:M de roles y permisos |
| 6 | `business_user_roles` | `id` PK, `UNIQUE(business_id, user_id)` | `business_id`, `user_id`, `role_id` | Membresía multiempresa y rol por empresa |
| 7 | `user_sessions` | `id` PK, `token_jti` UNIQUE | `user_id`, `business_id` | Sesiones JWT activas y revocadas (`revoked_at`) |
| 8 | `password_reset_tokens` | `id` PK, `token_hash` UNIQUE | `user_id` | Tokens SHA-256 temporales para recuperación de contraseña |
| 9 | `categories` | `id` PK, `UNIQUE(business_id, name)` | `business_id`, `parent_id -> categories` | Categorías jerárquicas por empresa |
| 10 | `suppliers` | `id` PK | `business_id` | Directorio de proveedores, `lead_time_days` y desempeño |
| 11 | `locations` | `id` PK, `UNIQUE(business_id, code)` | `business_id`, `parent_id -> locations` | Bodega, zona, estante o compartimento |
| 12 | `products` | `id` PK, `UNIQUE(business_id, sku)` | `business_id`, `category_id`, `supplier_id` | Catálogo con SKU, barcode, QR, costos, peso unitario, mínimo y baja lógica `active` |
| 13 | `inventory_balances` | `id` PK, `UNIQUE(product_id, location_id)` | `business_id`, `product_id`, `location_id` | Saldo actual por producto y ubicación con control de versión |
| 14 | `inventory_movements` | `id` PK, `idempotency_key` UNIQUE | `business_id`, `product_id`, `location_id`, `user_id` | Kardex transaccional con `stock_before`, `stock_after` y `source` |
| 15 | `replenishment_orders` | `id` PK, `UNIQUE(business_id, order_code)` | `business_id`, `supplier_id`, `requested_by`, `approved_by` | Órdenes y sugerencias de reposición sujetas a aprobación humana |
| 16 | `replenishment_order_items` | `id` PK | `order_id`, `product_id` | Detalle normalizado de líneas por orden de compra |
| 17 | `alerts` | `id` PK | `business_id`, `product_id`, `resolved_by` | Alertas de stock bajo, agotado, IoT, anomalías e integraciones |
| 18 | `iot_devices` | `id` PK, `UNIQUE(business_id, device_code)` | `business_id`, `location_id`, `product_id` | Registro de ESP32 + HX711 + cámara con hash de API key |
| 19 | `sensor_calibrations` | `id` PK | `business_id`, `device_id`, `product_id`, `calibrated_by` | Calibraciones vigentes e históricas de peso unitario y umbral |
| 20 | `device_events` | `id` PK, `event_key` UNIQUE | `business_id`, `device_id`, `product_id`, `reviewed_by`, `movement_id` | Eventos IoT con confianza y flujo `pending_review -> approved/rejected` |
| 21 | `ai_agent_runs` | `id` PK | `business_id`, `user_id` | Trazabilidad de ejecuciones de los 8 agentes IA |
| 22 | `external_api_logs` | `id` PK | `business_id` | Bitácora de consumo BCCR, Open Food Facts e IA sin secretos |
| 23 | `audit_logs` | `id` PK | `business_id`, `user_id` | Auditoría inmutable de acciones sensibles (`before_data`, `after_data`) |
| 24 | `legal_document_versions` | `id` PK | — | Versionado de Política de Privacidad y Términos y Condiciones |
| 25 | `consent_records` | `id` PK | `user_id`, `business_id`, `document_version_id` | Constancia de aceptación de documentos legales |
| 26 | `account_deletion_requests` | `id` PK | `user_id`, `business_id` | Solicitud verificada de supresión/anonimización (Ley N.° 8968) |
