# Reporte de QA Visual, Responsive, Accesibilidad y Logos — StockPilot v1.1

- **Fecha:** 2026-11-30
- **Alcance:** Auditoría de las 44 pantallas de StockPilot, verificación de preservación intacta de los logos originales restaurados, revisión de reglas CSS responsive (`375px`, `768px`, `1280px+`) y controles de accesibilidad.
- **Restricción cumplida:** **Cero rediseño visual** y **cero modificación de los logos restaurados**.

---

## 1. Transparencia sobre Alcance de Verificación en Navegador

- En este entorno Windows, el canal de automatización Chrome DevTools no dispone de puerto de depuración activo (`DevToolsActivePort` ausente en `AppData\Local\Google\Chrome\User Data`).
- Por criterio estricto de honestidad técnica:
  - Se validaron **código fuente, rutas React (`src/routes/AppRoutes.jsx`), componentes, hojas de estilo (`responsive.css`, `accessibility.css`, `variables.css`), pruebas DOM/RTL (`src/tests/visualQaAndLogos.test.jsx`, `uiComponents.test.jsx`, `scannerAndGovernance.test.jsx`), linter `oxlint` y build de producción `vite build`**.
  - **No se marcan pantallas como `Validado visualmente` en navegador real** ni se inventan capturas; las 44 pantallas permanecen con estado honesto **`Implementado`** en [`docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`](../design/MOCKUP_IMPLEMENTATION_MATRIX.md) hasta inspección visual directa en navegador por el usuario.

---

## 2. Verificación de Logos Originales Restaurados

Todos los recursos originales de marca y sus referencias restauradas permanecen **100 % intactos**:

| Recurso / Ubicación | Archivo verificado | Estado |
|---|---|---|
| Favicon oficial | `public/favicon.svg` + `index.html` (`<link rel="icon" href="/favicon.svg" />`) | **Intacto** |
| Archivos SVG originales (claro, oscuro, isotipo) | `public/logo-full-light.svg`, `public/logo-full-dark.svg`, `public/logo-isotype.svg` y `src/assets/brand/*` | **Intactos** |
| Componentes SVG originales | `src/assets/brand/LogoFull.jsx`, `src/assets/brand/LogoIsotype.jsx` | **Intactos** |
| Pantallas de autenticación (Login / Registro / Recuperar) | `src/layouts/AuthLayout.jsx` (`<LogoFull variant="dark" size={40} />` desktop y `variant="light" size={34}` móvil) | **Restaurado e intacto** (sin `.sp-brand-mark`) |
| Sidebar principal | `src/components/layout/Sidebar.jsx` (`<LogoFull variant="dark" size={32} showTagline={false} />`) | **Restaurado e intacto** |
| Barra superior móvil del Dashboard | `src/layouts/DashboardLayout.jsx` (`<LogoFull variant="dark" size={28} showTagline={false} />`) | **Restaurado e intacto** |
| Página de inicio, 404 y Loading | `HomePage.jsx`, `NotFoundPage.jsx`, `LoadingState.jsx` | **Intactos** |
| Prueba automatizada de regresión | `src/tests/visualQaAndLogos.test.jsx` | **Aprobada** |

---

## 3. Cobertura de las 44 Pantallas y Correcciones Puntuales (Sin Rediseño)

- **44/44 vistas mapeadas** en `src/routes/AppRoutes.jsx` y `docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md` (incluyendo los 5 dashboards por rol, 8 consolas de agentes `AG-01`..`AG-08`, 4 pantallas de Bodega Inteligente, 3 de integraciones, 4 de gobernanza y las 3 vistas móviles dedicadas).
- **Defectos puntuales detectados y corregidos sin cambiar el diseño:**
  1. Corregidas las descripciones invertidas de `AG-04` (Clasificador de productos) y `AG-05` (Analista de proveedores) en `docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`.
  2. Detectados DTOs desalineados en `AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`, `BccrExchangePage.jsx`, `OpenFoodFactsPage.jsx` (`externalService.js`) y `SensorCalibrationPage.jsx` (se corrigen en Fases 4, 5 y 7 manteniendo exactamente la misma estructura visual).
  3. Detectada exposición de botones de cuentas demo en `LoginPage.jsx` para builds de producción (se restringe en Fase 8 a entorno de desarrollo sin alterar el diseño del formulario).

---

## 4. Auditoría Responsive y de Accesibilidad

### 4.1 Breakpoints verificados en `src/styles/responsive.css`
- **Desktop (`1280px+` / `1440px+`):** Sidebar fijo, rejillas `.sp-grid-4`, `.sp-split-grid`, tablas completas (`.desktop-table-only`), `.mobile-only` oculto (`min-width: 769px`).
- **Tablet / Laptop compacta (`<= 1200px` y `<= 1024px`):** `.sp-grid-4` colapsa a 2 columnas; `.sp-split-grid` y `.auth-split-wrapper` apilan a 1 columna sin desbordamiento.
- **Móvil estándar (`<= 768px`) y móvil pequeño (`<= 390px`, cubre `375px`):**
  - Sidebar deslizable fuera de flujo (`margin-left: 0 !important`), barra superior Navy móvil + navegación inferior con `padding-bottom: 76px`.
  - `.kpi-grid` en matriz 2x2 táctil; botones con `min-height: 44px` (estándar táctil WCAG).
  - Tablas largas conmutan a tarjetas móviles (`.mobile-card-list`) o contenedor scrollable (`.table-container`).

### 4.2 Controles de accesibilidad verificados (`src/styles/accessibility.css` y layouts)
- Enlace `.skip-to-content` en `DashboardLayout.jsx` apuntando a `#main-dashboard-content` (`tabIndex={-1}`).
- Región viva `aria-live="polite"` (`#sr-announcements`) y `role="status"` en `LoadingState.jsx`, `role="alert"` en mensajes de error (`LoginPage.jsx`, `ScannerPage.jsx`).
- Foco visible por teclado (`:focus-visible` de 2 px en modo claro y oscuro).
- Soporte de movimiento reducido (`prefers-reduced-motion` y `data-reduced-motion="true"`), modo dislexia y filtros de daltonismo.
