# Optimización de Rendimiento del Bundle Frontend — StockPilot v1.1

- **Fecha de medición:** 2026-12-03
- **Herramienta de build:** Vite `8.3.1` (Rolldown)
- **Rama de optimización:** `perf/vite-bundle-optimization` (integrada en `develop` antes de `release/v1.1.0`)
- **Reglas respetadas:** Cero eliminación de funcionalidades, cero cambios de diseño y logos originales intactos.

---

## 1. Diagnóstico Inicial

En el build previo (`v1.1` pre-optimización), todas las páginas de `src/routes/AppRoutes.jsx` y la librería `xlsx` (`SheetJS`) se importaban de forma estática en el bundle principal:
- Un usuario que ingresaba a `/login` descargaba **`1,092.39 kB`** de JS (`320.02 kB` gzip) y **`45.46 kB`** de CSS (`8.90 kB` gzip), incluyendo módulos pesados como `xlsx`, `HomePage`, `ReportsPage`, `MovementsPage`, `SmartWarehousePage` y el Centro de IA.
- Vite emitía advertencia de chunk superior a `500 kB`.

---

## 2. Optimizaciones Implementadas

1. **División de rutas con `React.lazy` y `Suspense` (`src/routes/AppRoutes.jsx`):**
   - Las 33 páginas de la aplicación se cargan bajo demanda al navegar a cada ruta, con fallback accesible `<LoadingState message="Cargando vista de StockPilot..." />`.
   - Se mantienen eagerly-loaded únicamente los layouts base (`AuthLayout`, `DashboardLayout`) y los guards (`ProtectedRoute`, `RoleRoute`) para evitar parpadeos de interfaz.
2. **Importación dinámica de `xlsx` en exportación (`src/services/reportService.js`):**
   - `exportToExcel()` convierte `xlsx` a `await import('xlsx')`, evitando cargar SheetJS durante el render inicial de `/reportes` o el resto de la aplicación.
3. **Agrupación inteligente de vendors en Rolldown (`vite.config.js`):**
   - `build.rolldownOptions.output.codeSplitting.groups` separa:
     - `react-vendor` (`react`, `react-dom`, `react-router`, `react-router-dom`) — alta reutilización en caché del navegador.
     - `xlsx-vendor` (`xlsx`) — descargado únicamente al importar/exportar Excel.
     - `icons-vendor` (`lucide-react`) — compartido sin duplicar íconos entre vistas.

---

## 3. Comparativa Real Medida (Antes vs Después)

| Métrica medida por `vite build` | Antes (Monolito) | Después (Optimizado) | Diferencia real medida |
|---|---|---|---|
| **Entry JS principal (`index-*.js`)** | `1,092.39 kB` (`320.02 kB` gzip) | **`86.18 kB`** (`23.32 kB` gzip) | **-92.1 %** sin comprimir / **-92.7 %** gzip |
| **Carga JS inicial en `/login`** (`index` + `react-vendor` + `icons-vendor` + `LoginPage` + `api` + `runtime`) | `1,092.39 kB` (`320.02 kB` gzip) | **`381.01 kB`** (`118.65 kB` gzip) | **-65.1 %** sin comprimir / **-62.9 %** gzip |
| **CSS inicial (`index-*.css`)** | `45.46 kB` (`8.90 kB` gzip) | **`18.01 kB`** (`4.36 kB` gzip) | **-60.4 %** sin comprimir / **-51.0 %** gzip |
| **Chunk `xlsx-vendor` (bajo demanda)** | Mezclado en entry principal | **`424.03 kB`** (`141.31 kB` gzip) | Excluido 100 % de `/login`, `/dashboard` y catálogo |
| **Advertencias de chunk > 500 kB** | `1 advertencia` | **`0 advertencias`** | Eliminada completamente |
| **Tiempo de `vite build`** | `2.86 s` | **`2.31 s`** | `-0.55 s` |

### Principales chunks resultantes
- `dist/assets/index-*.js`: `86.18 kB` (`23.32 kB` gzip)
- `dist/assets/react-vendor-*.js`: `259.25 kB` (`82.29 kB` gzip)
- `dist/assets/icons-vendor-*.js`: `28.28 kB` (`9.57 kB` gzip)
- `dist/assets/xlsx-vendor-*.js`: `424.03 kB` (`141.31 kB` gzip) — *solo bajo demanda*
- `dist/assets/HomePage-*.js`: `51.83 kB` (`10.23 kB` gzip) — *solo en `/`*
- `dist/assets/MovementsPage-*.js`: `32.22 kB` (`9.23 kB` gzip) — *solo en `/movimientos`*
- `dist/assets/ReportsPage-*.js`: `31.39 kB` (`8.31 kB` gzip) — *solo en `/reportes`*
- `dist/assets/DashboardPage-*.js`: `16.98 kB` (`4.34 kB` gzip) — *solo en `/dashboard`*
- `dist/assets/LoginPage-*.js`: `3.79 kB` (`1.62 kB` gzip) — *solo en `/login`*

---

## 4. Validación Posterior a la Optimización

- `npm run build`: **Exitoso** (`2.31 s`, 0 advertencias de tamaño de chunk).
- `npm run lint`: **0 errores** (65 advertencias heredadas).
- `npm test -- --watchAll=false`: **11 / 11 suites · 74 / 74 pruebas aprobadas**.
