# Especificaciones Funcionales y Móviles — Pantallas sin Mockup Oficial

> Especificaciones derivadas del código real de [`frontend/src/routes/AppRoutes.jsx`](../../frontend/src/routes/AppRoutes.jsx) y [`frontend/src/styles/responsive.css`](../../frontend/src/styles/responsive.css) para las **6 rutas implementadas que no forman parte del catálogo original de 44 mockups**.  
> **Nota:** No se generaron imágenes nuevas. La validación visual interactiva en dispositivo/navegador móvil real (`375px`/`390px`) sigue marcada como pendiente.

---

## 1. `/` — Landing Pública (`frontend/src/pages/home/HomePage.jsx`)

- **Propósito:** Presentar la propuesta de valor de StockPilot a visitantes no autenticados, permitir cambiar entre tema claro/oscuro y dirigir al inicio de sesión (`/login`), registro de empresa (`/register`), documentos legales (`/privacidad`, `/terminos`) o directamente al panel (`/dashboard`) si ya existe sesión activa.
- **Acceso / Layout:** Ruta pública independiente (sin `DashboardLayout` ni `AuthLayout`).
- **Elementos principales:**
  - Barra superior informativa (release banner) y cabecera (`header.lp-navbar`) con `LogoFull`, alternador de tema (`Sun`/`Moon`), menú móvil desplegable (`mobileMenuOpen`) y botones de acceso (`Iniciar sesión` / `Ir al Dashboard`).
  - Hero principal con llamada a la acción, cinta de capacidades (`tickerItems`), tarjetas de módulos, demostración interactiva estática de conversaciones IA (`aiDemoConversations`, claramente cosmética/ilustrativa) y pie de página con enlaces legales.
- **Estados:**
  - **Vacío:** No aplica (contenido informativo estático).
  - **Cargando:** `Suspense` muestra `<LoadingState message="Cargando vista de StockPilot..." />` mientras carga el chunk lazy.
  - **Error:** No realiza llamadas obligatorias a API; ante error de navegación redirige a `/404`.
- **Comportamiento móvil (`<= 768px` / `<= 390px`):**
  - El menú superior colapsa en un botón hamburguesa (`Menu`/`X`) controlado por `mobileMenuOpen`.
  - Las grillas de tarjetas y el bloque de demostración apilan a una columna (`home.css` + `responsive.css`) y los botones táctiles mantienen altura accesible (`min-height: 44px`).

---

## 2. `/productos/nuevo` — Alta de Producto (`frontend/src/pages/products/ProductFormPage.jsx`)

- **Propósito:** Permitir a `admin` y `manager` crear un nuevo artículo en el catálogo del tenant, con soporte de prellenado desde Open Food Facts (`location.state?.prefill`), generación de SKU taxonómico (`generateTaxonomicSku`) y consulta asistiva al clasificador `AG-04`.
- **Acceso / Layout:** `ProtectedRoute` → `CompanyProtectedRoute` → `DashboardLayout` → `RoleRoute(['admin', 'manager'])`.
- **Elementos principales:**
  - Cabecera con botón `Volver` (`/productos`), título `Nuevo producto` y acciones de guardado.
  - Campos agrupados (`form-grid-2`, `form-grid-3`): nombre, SKU (con botón generador), código de barras, código QR, marca, descripción, categoría, proveedor, ubicación inicial, unidad, costo, precio de venta, peso unitario (kg), stock mínimo, stock inicial y URL de imagen segura.
  - Botón opcional `Sugerir clasificación con AG-04` que muestra la recomendación asistiva sin sobrescribir automáticamente.
- **Estados:**
  - **Cargando:** Mientras carga categorías, proveedores y ubicaciones (`loading === true`), renderiza `<LoadingState />`. Durante el envío deshabilita el botón con `saving === true`.
  - **Vacío:** Si no existen proveedores o ubicaciones aún, las listas muestran opción vacía/predeterminada sin bloquear el formulario; si `form.name` está vacío al pedir ayuda a `AG-04`, muestra `notifyInfo`.
  - **Error:** Fallos al cargar catálogos o guardar (p. ej. SKU duplicado o validación backend `422`) se notifican mediante `notifyError` manteniendo los datos ingresados.
- **Comportamiento móvil (`<= 768px` / `<= 390px`):**
  - En `responsive.css`, `.form-grid-2` y `.form-grid-3` colapsan a `grid-template-columns: 1fr !important`, `.page-header` se apila en columna y `.page-header-actions .btn` ocupa el ancho completo con `min-height: 44px`.
  - `.main-content` reserva `padding-bottom: 76px` para no quedar cubierto por `MobileNavigation`.

---

## 3. `/productos/:id/editar` — Edición de Producto (`frontend/src/pages/products/ProductFormPage.jsx`)

- **Propósito:** Permitir a `admin` y `manager` modificar metadatos, precios, proveedor, categoría, peso unitario y stock mínimo de un producto existente del tenant sin alterar directamente el Kardex.
- **Acceso / Layout:** `ProtectedRoute` → `CompanyProtectedRoute` → `DashboardLayout` → `RoleRoute(['admin', 'manager'])`.
- **Elementos principales:**
  - Comparte `ProductFormPage.jsx` en modo `isEditing = Boolean(id)`, precargando todos los campos desde `productService.getById(id)` y mostrando el stock actual de referencia (sin reemplazar movimientos de inventario).
- **Estados:**
  - **Cargando:** Muestra `<LoadingState />` hasta resolver en paralelo `categoryService.getAll()`, `supplierService.getAll()`, `inventoryService.getLocations()` y `productService.getById(id)`.
  - **Vacío / No encontrado:** Si el `id` no pertenece al tenant o no existe, la petición falla con `404` y dispara `notifyError`.
  - **Error:** Validaciones de campos obligatorios, URL insegura o conflicto de SKU/código de barras notifican error con `notifyError` y liberan el estado `saving`.
- **Comportamiento móvil (`<= 768px` / `<= 390px`):**
  - Mismo apilado vertical en 1 columna (`.form-grid-2`, `.form-grid-3`), encabezados adaptados (`font-size: 21px` en `<= 390px`) y botones táctiles de ancho completo.

---

## 4. `/restablecer-contrasena` — Restablecimiento Seguro de Contraseña (`frontend/src/pages/auth/ResetPasswordPage.jsx`)

- **Propósito:** Completar el flujo de recuperación de cuenta mediante un token temporal recibido por correo (`?token=...` o ingreso manual), validando su vigencia en backend y definiendo una nueva contraseña que revoca sesiones previas.
- **Acceso / Layout:** Ruta pública dentro de `AuthLayout` (panel dividido Navy/White en escritorio).
- **Elementos principales:**
  - Enlace `Volver al inicio de sesión` (`/login`), título y descripción.
  - Banner de validación exitosa (`Enlace verificado`) cuando `tokenValid === true`.
  - Campo condicional `Token de recuperación` (visible solo si no llegó por query string `?token=`).
  - Campos `Nueva contraseña (mín. 8 caracteres)`, indicador visual `PasswordStrengthIndicator`, `Confirmar nueva contraseña` y botón `Confirmar nueva contraseña`.
- **Estados:**
  - **Cargando:** Mientras verifica el token inicial muestra `"Validando enlace temporal de seguridad..."` (`tokenChecking === true`); al enviar muestra estado `loading` en el botón principal.
  - **Vacío:** Si el usuario accede sin `?token=`, habilita el campo manual de token y exige completarlo antes de enviar.
  - **Error:** Si el token expiró o es inválido (`tokenValid === false`), muestra alerta accesible `role="alert"` y deshabilita el botón de envío (`disabled={tokenValid === false}`). También valida longitud mínima (8) y coincidencia de contraseñas.
- **Comportamiento móvil (`<= 768px` / `<= 390px`):**
  - `responsive.css` oculta `.auth-hero-panel` (`display: none !important`), reduce `.auth-card` a `padding: 24px 20px` y presenta el formulario centrado a ancho completo con botones táctiles (`min-height: 44px`).

---

## 5. `/aceptar-invitacion` — Aceptación de Invitación Multiempresa (`frontend/src/pages/auth/AcceptInvitationPage.jsx`)

- **Propósito:** Permitir a un usuario invitado confirmar voluntariamente su incorporación a una empresa adicional (`BusinessUserRole`) con el rol asignado, validando el token de invitación y confirmando su contraseña antes de activar la membresía.
- **Acceso / Layout:** Ruta pública dentro de `AuthLayout`.
- **Elementos principales:**
  - Enlace `Volver al inicio de sesión`, título `Invitación empresarial`.
  - Tarjeta resumen con `details.businessName`, `ROLE_LABELS[details.role]` y correo destinatario.
  - Campo editable `Nombre a mostrar en esta empresa` (`fullName`), campo `Confirma tu contraseña actual de StockPilot` con `PasswordStrengthIndicator` y botón `Aceptar invitación y unirme`.
- **Estados:**
  - **Cargando:** Muestra `"Validando invitación..."` (`checking === true`) al consultar `authService.validateInvitation(token)`; durante la confirmación bloquea el botón con `loading === true`.
  - **Vacío (sin token):** Si falta `?token=` en la URL, no renderiza el formulario y muestra alerta `role="alert"` (`"No se proporcionó un token de invitación válido."`).
  - **Error:** Invitación vencida, ya usada, contraseña incorrecta o fallo de red se despliegan en el contenedor `role="alert"` manteniendo la posibilidad de reintentar o volver a `/login`.
- **Comportamiento móvil (`<= 768px` / `<= 390px`):**
  - Oculta `.auth-hero-panel` bajo `768px`, ajusta padding de `.auth-card` (`24px 20px`) y presenta la tarjeta de empresa y campos en columna única con botón de ancho `100%`.

---

## 6. `/404` y `*` — Página No Encontrada (`frontend/src/pages/NotFoundPage.jsx`)

- **Propósito:** Informar claramente cuando una URL no existe o fue reubicada y ofrecer salida inmediata sin romper la navegación de la aplicación.
- **Acceso / Layout:** Ruta comodín pública/privada sin layout envolvente, centrada en `min-height: 100vh`.
- **Elementos principales:**
  - `LogoFull` (`size={44}`, con tagline), numeral destacado `404`, título `Página no encontrada`, mensaje descriptivo y dos acciones: `Regresar` (`navigate(-1)`) y `Volver al Dashboard` (`navigate('/dashboard')`).
- **Estados:**
  - **Vacío / Cargando / Error:** Es una vista de estado de error de enrutamiento puramente presentacional; no depende de llamadas HTTP ni estado remoto.
- **Comportamiento móvil (`<= 768px` / `<= 390px`):**
  - Contenedor flex centrado con `padding: 24px`, texto limitado a `max-width: 460px` y contenedor de botones con `flex-wrap: wrap` y `min-height: 44px` en móvil.
