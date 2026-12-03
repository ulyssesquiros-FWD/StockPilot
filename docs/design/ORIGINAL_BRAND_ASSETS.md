# Recursos Gráficos y Logos Originales — StockPilot

Este documento registra la auditoría del historial Git y la restauración puntual de los logos originales de **StockPilot** sobre la rama `fix/restore-original-logos`, sin modificar el diseño, la distribución ni la estructura actual de la interfaz.

---

## 1. Inventario de Recursos Originales en el Repositorio

Todos los archivos gráficos y componentes SVG originales fueron incorporados en el commit inicial **`8dcca7e`** (*"feat: Versión inicial v1.0 - StockPilot (FWD Academy Final Project)"*) y permanecieron intactos en **`a7d7970`** (último commit previo a la reconstrucción visual):

| Recurso | Ruta | Formato | Commit de origen | Estado del archivo |
|---|---|---|---|---|
| **Favicon oficial** | `public/favicon.svg` | SVG | `8dcca7e` (intacto en `a7d7970`) | Conservado intacto |
| **Logo horizontal (fondo claro)** | `public/logo-full-light.svg` y `src/assets/brand/logo-full-light.svg` | SVG | `8dcca7e` (intacto en `a7d7970`) | Conservado intacto |
| **Logo horizontal (fondo oscuro)** | `public/logo-full-dark.svg` y `src/assets/brand/logo-full-dark.svg` | SVG | `8dcca7e` (intacto en `a7d7970`) | Conservado intacto |
| **Isotipo oficial (caja 3D + barras + órbita)** | `public/logo-isotype.svg` y `src/assets/brand/logo-isotype.svg` | SVG | `8dcca7e` (intacto en `a7d7970`) | Conservado intacto |
| **Componente React Logo completo** | `src/assets/brand/LogoFull.jsx` | JSX/SVG | `8dcca7e` (intacto en `a7d7970`) | Conservado intacto |
| **Componente React Isotipo** | `src/assets/brand/LogoIsotype.jsx` | JSX/SVG | `8dcca7e` (intacto en `a7d7970`) | Conservado intacto |

> **Nota sobre archivos perdidos:** Ningún archivo SVG/PNG de logo original fue eliminado ni sobrescrito en `public/` o `src/assets/brand/`; únicamente habían sido sustituidas sus **referencias** en tres componentes de layout (`AuthLayout.jsx`, `Sidebar.jsx`, `DashboardLayout.jsx`) por un distintivo tipográfico temporal `<span className="sp-brand-mark">S</span>` durante el commit `93534c9` (`feature/stockpilot-ui-mockups`).

---

## 2. Ubicaciones Auditadas y Cambios Puntuales Realizados

| Ubicación | Estado anterior (`a7d7970`) | Estado tras reconstrucción (`93534c9`) | Acción en `fix/restore-original-logos` | Componente |
|---|---|---|---|---|
| **Favicon** | `<link rel="icon" href="/favicon.svg" />` | Conservado intacto | Sin cambios necesarios | `index.html` |
| **Página de inicio (Home)** | `<LogoFull />` (navbar y footer) y `<LogoIsotype />` (CTA) | Conservado intacto | Sin cambios necesarios | `src/pages/home/HomePage.jsx` |
| **Pantalla 404 y Loading** | `<LogoFull size={44} />` y `<LogoIsotype size={44} />` | Conservado intacto | Sin cambios necesarios | `src/pages/NotFoundPage.jsx`, `src/components/ui/LoadingState.jsx` |
| **Header desktop** | No contenía logo | No contiene logo | Sin cambios (no se agregan logos nuevos) | `src/components/layout/Header.jsx` |
| **Autenticación (Login / Registro / Recuperar)** | `<LogoFull variant="dark" size={40} />` en panel izquierdo | Sustituido por `<span className="sp-brand-mark">S</span>` en panel izquierdo y vista móvil | **Restaurado** `<LogoFull variant="dark" size={40} showTagline={true} />` (desktop) y `<LogoFull variant="light" size={34} showTagline={true} />` (móvil) | `src/layouts/AuthLayout.jsx` |
| **Sidebar** | `<LogoFull variant="dark" size={32} showTagline={false} />` | Sustituido por `<span className="sp-brand-mark">S</span>` + texto manual | **Restaurado** `<LogoFull variant="dark" size={32} showTagline={false} />` | `src/components/layout/Sidebar.jsx` |
| **Barra superior móvil del Dashboard** | N/A (añadida en layout responsive) | Usaba `<span className="sp-brand-mark">S</span>` + texto manual | **Restaurado** `<LogoFull variant="dark" size={28} showTagline={false} />` | `src/layouts/DashboardLayout.jsx` |

---

## 3. Confirmación de Preservación de Diseño

- No se modificaron archivos CSS (`variables.css`, `globals.css`, `responsive.css`), ni la paleta de colores, ni las dimensiones de Sidebar, Header, tarjetas KPI, tablas ni formularios.
- Todos los módulos funcionales, rutas y pruebas permanecen intactos.
