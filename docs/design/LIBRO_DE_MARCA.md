# Libro de Marca — StockPilot

> Documento de identidad visual derivado estrictamente del código fuente real del repositorio **StockPilot** (`frontend/src/styles/variables.css`, `frontend/src/styles/globals.css`, `frontend/index.html` y `frontend/src/assets/brand/`).  
> Todos los valores **RGB** y **CMYK** fueron calculados matemáticamente a partir de los valores **HEX** declarados en el CSS y los SVG oficiales (conversión estándar sRGB → CMYK sin perfil ICC específico de imprenta). Cualquier especificación que no exista en el código fuente se marca explícitamente como **`no verificado`**.

---

## 1. Esencia de Marca Verificada en Código

| Elemento | Valor verificado | Fuente en código |
|---|---|---|
| **Nombre oficial** | **StockPilot** (compuesto por `Stock` + `Pilot`) | `frontend/src/assets/brand/LogoFull.jsx`, `frontend/index.html` |
| **Lema / Tagline** | *Tu inventario, en control.* | `frontend/src/assets/brand/LogoFull.jsx`, `logo-full-light.svg`, `frontend/index.html` |
| **Color de tema navegador (`theme-color`)** | `#0B1F3A` | `frontend/index.html` (`<meta name="theme-color" content="#0B1F3A" />`) |
| **Misión / Visión / Valores / Tono editorial formal** | `[PENDIENTE: usuario]` *(no verificado en código)* | No existe documento de estrategia verbal en el repositorio |

---

## 2. Logotipo e Isotipo (`frontend/src/assets/brand/`)

### 2.1 Inventario de Activos Oficiales

| Archivo | Tipo | `viewBox` / Proporción | Uso principal |
|---|---|---|---|
| `frontend/src/assets/brand/LogoFull.jsx` | Componente React | `340 × 90` (isotipo + wordmark + tagline opcional) | Cabeceras, login/registro, landing y barras laterales |
| `frontend/src/assets/brand/LogoIsotype.jsx` | Componente React | `120 × 100` (y variante `app-icon` cuadrada) | Favicon, barra lateral colapsada, ícono de app y avatares de marca |
| `frontend/src/assets/brand/logo-full-light.svg` | SVG estático | `0 0 340 90` | Logotipo completo sobre fondos claros |
| `frontend/src/assets/brand/logo-full-dark.svg` | SVG estático | `0 0 340 90` | Logotipo completo sobre fondos oscuros / Navy |
| `frontend/src/assets/brand/logo-isotype.svg` | SVG estático | `0 0 120 100` | Isotipo vectorial independiente |

### 2.2 Anatomía del Isotipo (`LogoIsotype.jsx` / `logo-isotype.svg`)

El isotipo representa una **caja logística 3D en perspectiva isométrica** en degradados azul corporativo con franja de sellado superior, rodeada por una **órbita dinámica verde esmeralda** en su base y acompañada en el lateral derecho por **tres barras ascendentes de analítica** y una **flecha de crecimiento** apuntando hacia arriba y a la derecha.

### 2.3 Variantes Implementadas en Código

1. **Full Color Claro (`variant="light"`)**: palabra `Stock` en `#08264E`, `Pilot` en `#00B67A`, tagline en `#526071` y degradados azules/verdes estándar sobre fondos claros (`#FFFFFF`, `#F8FAFC`).
2. **Full Color Oscuro (`variant="dark"`)**: palabra `Stock` en `#FFFFFF`, `Pilot` en `#00D68B`, tagline en `#94A3B8` y degradados iluminados sobre fondos oscuros (`#0B1F3A`, `#091322`, `#111F33`).
3. **Monocromo Negro (`variant="monochrome-black"`)**: trazos y rellenos en `#000000` con contornos interiores `#FFFFFF` para aplicaciones a una tinta sobre fondo claro.
4. **Monocromo Blanco (`variant="monochrome-white"`)**: trazos y rellenos en `#FFFFFF` (tagline `#E2E8F0`) con contornos interiores `#000000` para aplicaciones invertidas sobre fondo oscuro.
5. **App Icon (`variant="app-icon"`)**: isotipo centrado dentro de un contenedor cuadrado con fondo `#FFFFFF`, borde `1px solid rgba(0,0,0,0.06)`, sombra suave y radio de esquina redondeado equivalente al **22% del tamaño** (`borderRadius = Math.round(size * 0.22)`).

### 2.4 Parámetros de Construcción No Presentes en Código

| Especificación gráfica | Estado |
|---|---|
| Área de protección / margen de seguridad en `mm` o múltiplos de `x` | `[PENDIENTE: usuario]` *(no verificado en CSS/SVG)* |
| Tamaño mínimo físico de impresión (`mm`) | `[PENDIENTE: usuario]` *(en UI web se usa por defecto `height = 44` en `LogoFull` y `size = 48` en `LogoIsotype`, sin mínimo físico impreso)* |
| Retícula constructiva formal y ángulos normativos | `[PENDIENTE: usuario]` *(no verificado)* |
| Usos en papelería, uniformes o rotulación física | `[PENDIENTE: usuario]` *(no verificado)* |

---

## 3. Paleta de Colores Oficial

> **Nota técnica:** Los valores CMYK corresponden a la conversión matemática estándar `sRGB -> CMYK` redondeada al entero más cercano. Las equivalencias **Pantone (PMS)** y perfiles de prensa (**ISO Coated / FOGRA39 / SWOP**) se marcan como **`[PENDIENTE: usuario]`** *(no verificado en el repositorio)*.

### 3.1 Colores Principales de Interfaz (`frontend/src/styles/variables.css`)

| Token CSS / Nombre | HEX | RGB | CMYK (calculado desde sRGB) | Fuente |
|---|---|---|---|---|
| `--sp-navy` / `--color-dark-blue` (Azul Marino Institucional) | `#0B1F3A` | `rgb(11, 31, 58)` | `C:81% M:47% Y:0% K:77%` | `variables.css` |
| `--sp-navy-light` (Azul Marino Claro) | `#132C4E` | `rgb(19, 44, 78)` | `C:76% M:44% Y:0% K:69%` | `variables.css` |
| `--sp-blue` / `--color-primary-blue` (Azul Primario Acción) | `#2563EB` | `rgb(37, 99, 235)` | `C:84% M:58% Y:0% K:8%` | `variables.css` |
| `--sp-blue-hover` (Azul Primario Hover) | `#1D4ED8` | `rgb(29, 78, 216)` | `C:87% M:64% Y:0% K:15%` | `variables.css` |
| `--color-secondary-blue` (Azul Secundario) | `#3B82F6` | `rgb(59, 130, 246)` | `C:76% M:47% Y:0% K:4%` | `variables.css` |
| `--sp-sky` / `--color-primary-blue-light` (Azul Cielo Suave) | `#EAF2FF` | `rgb(234, 242, 255)` | `C:8% M:5% Y:0% K:0%` | `variables.css` |
| `--sp-green` / `--color-primary-green` (Verde Esmeralda Acción) | `#10B981` | `rgb(16, 185, 129)` | `C:91% M:0% Y:30% K:27%` | `variables.css` |
| `--sp-green-hover` (Verde Esmeralda Hover) | `#059669` | `rgb(5, 150, 105)` | `C:97% M:0% Y:30% K:41%` | `variables.css` |
| `--color-secondary-green` (Verde Menta Secundario) | `#34D399` | `rgb(52, 211, 153)` | `C:75% M:0% Y:27% K:17%` | `variables.css` |
| `--sp-green-light` (Verde Fondo Suave) | `#ECFDF5` | `rgb(236, 253, 245)` | `C:7% M:0% Y:3% K:1%` | `variables.css` |

### 3.2 Colores Semánticos y Estados (`frontend/src/styles/variables.css`)

| Token CSS / Rol | HEX | RGB | CMYK (calculado desde sRGB) | Uso en StockPilot |
|---|---|---|---|---|
| `--sp-amber` / `--color-warning-yellow` | `#D99122` | `rgb(217, 145, 34)` | `C:0% M:33% Y:84% K:15%` | Stock bajo, alertas preventivas, aprobación humana |
| `--sp-amber-light` | `#FEF3C7` | `rgb(254, 243, 199)` | `C:0% M:4% Y:22% K:0%` | Fondo de avisos y etiquetas de advertencia |
| `--sp-red` / `--color-danger-red` | `#D94848` | `rgb(217, 72, 72)` | `C:0% M:67% Y:67% K:15%` | Productos agotados, errores críticos, revocación/eliminación |
| `--sp-red-light` | `#FEE2E2` | `rgb(254, 226, 226)` | `C:0% M:11% Y:11% K:0%` | Fondo de alertas de peligro o error |

### 3.3 Neutros — Modo Claro y Modo Oscuro (`frontend/src/styles/variables.css`)

| Token CSS / Modo | HEX | RGB | CMYK (calculado desde sRGB) |
|---|---|---|---|
| `--sp-ink` / `--text-main` (Texto principal claro) | `#17263C` | `rgb(23, 38, 60)` | `C:62% M:37% Y:0% K:76%` |
| `--sp-muted` / `--text-muted` (Texto secundario claro) | `#64748B` | `rgb(100, 116, 139)` | `C:28% M:17% Y:0% K:45%` |
| `--bg-app` (Fondo aplicación claro) | `#F8FAFC` | `rgb(248, 250, 252)` | `C:2% M:1% Y:0% K:1%` |
| `--bg-surface` / `--color-white` (Superficie tarjetas claro) | `#FFFFFF` | `rgb(255, 255, 255)` | `C:0% M:0% Y:0% K:0%` |
| `--bg-surface-alt` (Superficie alterna claro) | `#F1F5F9` | `rgb(241, 245, 249)` | `C:3% M:2% Y:0% K:2%` |
| `--border-color` (Bordes claro) | `#E2E8F0` | `rgb(226, 232, 240)` | `C:6% M:3% Y:0% K:6%` |
| `--bg-app` (Modo oscuro `[data-theme='dark']`) | `#091322` | `rgb(9, 19, 34)` | `C:74% M:44% Y:0% K:87%` |
| `--bg-surface` (Modo oscuro) | `#111F33` | `rgb(17, 31, 51)` | `C:67% M:39% Y:0% K:80%` |
| `--bg-surface-alt` (Modo oscuro) | `#0B1728` | `rgb(11, 23, 40)` | `C:73% M:42% Y:0% K:84%` |
| `--bg-surface-hover` (Modo oscuro) | `#1B2D47` | `rgb(27, 45, 71)` | `C:62% M:37% Y:0% K:72%` |
| `--border-color` (Modo oscuro) | `#233754` | `rgb(35, 55, 84)` | `C:58% M:35% Y:0% K:67%` |
| `--text-muted` (Modo oscuro) | `#94A3B8` | `rgb(148, 163, 184)` | `C:20% M:11% Y:0% K:28%` |

### 3.4 Colores Específicos del Logotipo e Isotipo (`frontend/src/assets/brand/`)

| Elemento gráfico | HEX | RGB | CMYK (calculado desde sRGB) | Fuente |
|---|---|---|---|---|
| Wordmark `"Stock"` (claro) | `#08264E` | `rgb(8, 38, 78)` | `C:90% M:51% Y:0% K:69%` | `LogoFull.jsx` / `logo-full-light.svg` |
| Wordmark `"Pilot"` (claro) | `#00B67A` | `rgb(0, 182, 122)` | `C:100% M:0% Y:33% K:29%` | `LogoFull.jsx` / `logo-full-light.svg` |
| Tagline (claro) | `#526071` | `rgb(82, 96, 113)` | `C:27% M:15% Y:0% K:56%` | `LogoFull.jsx` / `logo-full-light.svg` |
| Wordmark `"Pilot"` (oscuro) | `#00D68B` | `rgb(0, 214, 139)` | `C:100% M:0% Y:35% K:16%` | `LogoFull.jsx` / `logo-full-dark.svg` |
| Isotipo Caja Superior (inicio claro) | `#1E6FD9` | `rgb(30, 111, 217)` | `C:86% M:49% Y:0% K:15%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Caja Superior (fin claro) | `#0B56B8` | `rgb(11, 86, 184)` | `C:94% M:53% Y:0% K:28%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Caja Izquierda (inicio claro) | `#09387A` | `rgb(9, 56, 122)` | `C:93% M:54% Y:0% K:52%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Caja Izquierda (fin claro) | `#052452` | `rgb(5, 36, 82)` | `C:94% M:56% Y:0% K:68%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Caja Derecha (inicio claro) | `#0F60C9` | `rgb(15, 96, 201)` | `C:93% M:52% Y:0% K:21%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Caja Derecha (fin claro) | `#08479E` | `rgb(8, 71, 158)` | `C:95% M:55% Y:0% K:38%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Barras Crecimiento (inicio claro) | `#00D287` | `rgb(0, 210, 135)` | `C:100% M:0% Y:36% K:18%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Barras Crecimiento (fin claro) | `#00A86B` | `rgb(0, 168, 107)` | `C:100% M:0% Y:36% K:34%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Flecha Crecimiento (claro) | `#00C87E` | `rgb(0, 200, 126)` | `C:100% M:0% Y:37% K:22%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Órbita (inicio claro) | `#00DCA0` | `rgb(0, 220, 160)` | `C:100% M:0% Y:27% K:14%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Órbita (medio claro) | `#00BF80` | `rgb(0, 191, 128)` | `C:100% M:0% Y:33% K:25%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Isotipo Órbita (fin claro) | `#009960` | `rgb(0, 153, 96)` | `C:100% M:0% Y:37% K:40%` | `LogoIsotype.jsx` / `logo-isotype.svg` |
| Monocromo Negro | `#000000` | `rgb(0, 0, 0)` | `C:0% M:0% Y:0% K:100%` | `LogoFull.jsx` / `LogoIsotype.jsx` |

---

## 4. Sistema Tipográfico (`frontend/index.html`, `variables.css`, `globals.css`)

### 4.1 Familia y Pesos Cargados

- **Fuente principal:** `Inter` (Google Fonts en `frontend/index.html`).
- **Pesos cargados:** `400` (Regular), `500` (Medium), `600` (SemiBold), `700` (Bold), `800` (ExtraBold).
- **Pila de respaldo CSS (`--font-base`):** `'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`.
- **Fuente del wordmark:** `'Inter', -apple-system, sans-serif`, peso `800` (`letter-spacing: -1` en SVG); tagline en peso `500` (`letter-spacing: -0.2`).
- **Fuente monoespaciada dedicada:** **no verificado** (el sistema usa la fuente monoespaciada predeterminada del navegador en bloques `<code>` y `<pre>`).

### 4.2 Escala Tipográfica y Accesibilidad

| Nivel / Token | Peso (`globals.css`) | Estándar (`:root`) | Grande (`.font-size-large`) | Extra Grande (`.font-size-xlarge`) | Interlineado / Tracking |
|---|---|---|---|---|---|
| `h1` (`--fs-h1`) | `800` | `28px` | `32px` | `36px` | `1.22` / `-0.02em` |
| `h2` (`--fs-h2`) | `700` | `22px` | `26px` | `30px` | `1.30` / `-0.015em` |
| `h3` (`--fs-h3`) | `600` | `18px` | `20px` | `22px` | `1.35` / normal |
| `h4` (`--fs-h4`) | `600` | `15px` | `17px` | `19px` | `1.40` / normal |
| Cuerpo (`--fs-body`) | `400` | `14px` | `16px` | `18px` | `1.50` / normal |
| Secundario (`--fs-secondary`) | `400` | `12px` | `14px` | `16px` | heredado |
| Botones (`--fs-btn`) | `600` | `14px` | `16px` | `18px` | heredado |
| Etiquetas (`--fs-label`) | `500`–`600` | `13px` | `15px` | `17px` | heredado |

---

## 5. Tokens de Espaciado, Radios y Sombras (`frontend/src/styles/variables.css`)

- **Espaciado:** `--space-xs: 4px`, `--space-sm: 8px`, `--space-md: 16px`, `--space-lg: 24px`, `--space-xl: 32px`, `--space-2xl: 48px`.
- **Radios de borde:** `--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`, `--radius-xl: 18px`, `--radius-full: 9999px`.
- **Iconografía UI:** Librería `lucide-react` (`frontend/package.json`).
- **Layout base:** `--sidebar-width: 260px` (`240px` en `<= 1024px`), `--header-height: 64px`, contenedor máximo `1460px`.

---

## 6. Resumen de Elementos `[PENDIENTE: usuario]` (No Derivables del Código)

Para evitar inventar especificaciones inexistentes en el repositorio, quedan marcados explícitamente como **`[PENDIENTE: usuario]`** (ver consolidado en [`docs/PENDIENTES_USUARIO.md`](../PENDIENTES_USUARIO.md)):

1. **Equivalencias Pantone (PMS)** para colores corporativos y de logotipo.
2. **Perfil ICC de impresión CMYK** (los CMYK incluidos son conversión matemática sRGB → CMYK).
3. **Área de seguridad / respeto del logotipo** en milímetros o módulos geométricos formales.
4. **Tamaño mínimo físico de reproducción impresa** y **retícula constructiva original en Illustrator/Figma**.
5. **Aplicaciones offline** (tarjetas de presentación, papelería, empaques, uniformes) y **manual de estilo verbal/editorial**.
