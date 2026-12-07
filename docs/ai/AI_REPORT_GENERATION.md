# Generación de Reportes Descargables desde el Chat — StockPilot AI

## 1. Flujo Integral
1. El usuario solicita un informe en lenguaje natural desde el chat o mediante `POST /api/v1/ai/reports`.
2. [`reportCatalog.js`](../../backend/src/services/reports/reportCatalog.js) identifica el tipo autorizado de reporte, formato (`pdf`, `xlsx`, `csv`) y rango temporal (`today`, `72h`, `7d`, `30d` o fechas explícitas).
3. [`reportPermissionService.js`](../../backend/src/services/reports/reportPermissionService.js) valida los permisos RBAC del usuario autenticado.
4. [`reportDataService.js`](../../backend/src/services/reports/reportDataService.js) ejecuta exclusivamente consultas Sequelize parametrizadas y aisladas por `business_id` (nunca SQL libre del LLM).
5. [`reportGenerator.js`](../../backend/src/services/reports/reportGenerator.js) produce el documento binario real (`%PDF-1.4`, `.xlsx` OOXML ZIP o `.csv` UTF-8 BOM).
6. [`reportStorageService.js`](../../backend/src/services/reports/reportStorageService.js) almacena el archivo en el directorio privado `backend/storage/private_reports/<business_id>/` (excluido de Git y sin exposición pública) con TTL configurable (`AI_REPORT_TTL_HOURS`, 24h por defecto).
7. [`reportOrchestrator.js`](../../backend/src/services/reports/reportOrchestrator.js) gestiona estados `pending -> processing -> completed | failed | expired` en `ai_generated_reports` y audita generación y descargas (`GENERATE_AI_REPORT`, `DOWNLOAD_AI_REPORT`).

## 2. Catálogo Autorizado (6 Familias)
- **Inventario:** `inventory_general`, `inventory_by_category`, `inventory_critical`, `inventory_out_of_stock`, `inventory_by_location`, `inventory_reserved`, `inventory_rotation`, `inventory_history`.
- **Movimientos:** `movements_kardex`, `movements_entries`, `movements_exits`, `movements_transfers`, `movements_adjustments`, `movements_returns`, `movements_by_product`, `movements_by_user`, `movements_by_period`.
- **Compras y Proveedores:** `suppliers_directory`, `purchases_by_period`, `purchases_by_supplier`, `orders_pending`, `orders_completed`, `replenishment_recommended`.
- **Alertas e IoT:** `alerts_pending`, `alerts_critical`, `alerts_resolved`, `alerts_history`, `iot_events`.
- **Análisis Empresarial:** `executive_summary`, `inventory_performance`, `period_comparison`, `inventory_valuation`, `replenishment_kpis`.
- **Inteligencia Artificial:** `ai_runs_summary`, `ai_agent_performance`, `ai_token_usage`, `ai_recommendations`, `ai_fallbacks_errors`.

## 3. Diseño de Documentos y Seguridad de Descarga
- **PDF ([`pdfReportService.js`](../../backend/src/services/reports/pdfReportService.js)):** logotipo vectorial StockPilot (`#0B1F3A` + `#10B981`), empresa, período, filtros, resumen ejecutivo, KPIs, gráfico de barras cuando aplica, tabla paginada, fuente de datos, limitaciones y numeración `Página X de Y`.
- **Excel XLSX ([`excelReportService.js`](../../backend/src/services/reports/excelReportService.js)):** hojas separadas (*Resumen Ejecutivo* y *Detalle* + anexos), formatos numéricos, ancho ajustado, autofiltro y neutralización contra inyección de fórmulas.
- **CSV ([`csvReportService.js`](../../backend/src/services/reports/csvReportService.js)):** UTF-8 BOM, escape RFC-4180 y neutralización contra fórmulas (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **Descarga protegida (`GET /api/v1/ai/reports/:id/download`):** exige JWT, verifica `business_id`, propietario o `admin`/`auditor`, permisos RBAC del tipo de reporte, vigencia (`410` si expiró) y existencia física en disco (`404` si no existe).
