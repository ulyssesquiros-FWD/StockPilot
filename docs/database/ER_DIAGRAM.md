# Diagrama Entidad-Relación (3FN) — StockPilot

El modelo relacional de StockPilot está normalizado al menos hasta **Tercera Forma Normal (3FN)** e incorpora aislamiento multiempresa mediante `business_id` en todas las tablas operativas y validación de pertenencia por `business_user_roles`.

```mermaid
erDiagram
  BUSINESSES ||--o{ BUSINESS_USER_ROLES : "tiene"
  USERS ||--o{ BUSINESS_USER_ROLES : "pertenece"
  ROLES ||--o{ BUSINESS_USER_ROLES : "asigna"
  ROLES ||--o{ ROLE_PERMISSIONS : "agrupa"
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : "autoriza"
  USERS ||--o{ USER_SESSIONS : "inicia"
  USERS ||--o{ PASSWORD_RESET_TOKENS : "solicita"

  BUSINESSES ||--o{ CATEGORIES : "define"
  BUSINESSES ||--o{ SUPPLIERS : "gestiona"
  BUSINESSES ||--o{ LOCATIONS : "estructura"
  BUSINESSES ||--o{ PRODUCTS : "posee"
  CATEGORIES ||--o{ PRODUCTS : "clasifica"
  SUPPLIERS ||--o{ PRODUCTS : "suministra"

  PRODUCTS ||--o{ INVENTORY_BALANCES : "mantiene"
  LOCATIONS ||--o{ INVENTORY_BALANCES : "almacena"
  PRODUCTS ||--o{ INVENTORY_MOVEMENTS : "registra"
  LOCATIONS ||--o{ INVENTORY_MOVEMENTS : "ubica"
  USERS ||--o{ INVENTORY_MOVEMENTS : "ejecuta"

  SUPPLIERS ||--o{ REPLENISHMENT_ORDERS : "recibe"
  REPLENISHMENT_ORDERS ||--o{ REPLENISHMENT_ORDER_ITEMS : "contiene"
  PRODUCTS ||--o{ REPLENISHMENT_ORDER_ITEMS : "solicita"
  PRODUCTS ||--o{ ALERTS : "dispara"

  LOCATIONS ||--o{ IOT_DEVICES : "monitorea"
  IOT_DEVICES ||--o{ SENSOR_CALIBRATIONS : "calibra"
  IOT_DEVICES ||--o{ DEVICE_EVENTS : "emite"
  INVENTORY_MOVEMENTS ||--o| DEVICE_EVENTS : "origina"

  BUSINESSES ||--o{ AI_AGENT_RUNS : "audita"
  BUSINESSES ||--o{ EXTERNAL_API_LOGS : "registra"
  BUSINESSES ||--o{ AUDIT_LOGS : "traza"
  LEGAL_DOCUMENT_VERSIONS ||--o{ CONSENT_RECORDS : "versiona"
  USERS ||--o{ CONSENT_RECORDS : "acepta"
  USERS ||--o{ ACCOUNT_DELETION_REQUESTS : "solicita"
```

## Reglas de Normalización e Integridad

1. **1FN:** Campos atómicos; relaciones N:M (`roles <-> permissions`, `users <-> businesses`) separadas en tablas puente.
2. **2FN:** Todos los atributos no clave dependen de la clave primaria completa (incluyendo claves compuestas en `role_permissions` y pares únicos `(business_id, user_id)` o `(product_id, location_id)`).
3. **3FN:** Sin dependencias transitivas; los nombres de categoría, proveedor, ubicación y usuario no se duplican en `products` ni en `inventory_movements`.
4. **Saldo vs. Kardex:** `inventory_balances` mantiene el saldo actual por `(product_id, location_id)` con control optimista `version`; `inventory_movements` conserva el historial inmutable con `stock_before`, `stock_after` e `idempotency_key` único.
