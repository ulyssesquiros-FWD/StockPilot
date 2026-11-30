# Gobernanza de GitHub, Etiquetas, Milestones y Backlog — StockPilot

## 1. Estrategia de Ramas

- `main`: Rama de producción estable. Prohibido realizar commits directos o `push --force`. Recibe únicamente integraciones revisadas desde `release/*` o `hotfix/*`.
- `develop`: Rama principal de integración. Todas las ramas `feature/*` y `fix/*` parten de `develop` y regresan a `develop` mediante Pull Request (`--no-ff` tras aprobar CI).
- `feature/*`: Ramas por unidad funcional independiente.
- `fix/*` y `hotfix/*`: Correcciones puntuales o críticas.
- `release/vX.Y.Z`: Estabilización, documentación final y preparación de entrega hacia `main`.

---

## 2. Protección Recomendada en GitHub (Branch Protection Rules)

Aplicar en `Settings -> Branches` cuando se sincronice el repositorio:
1. **`main`**:
   - Require a pull request before merging (mínimo 1 aprobación).
   - Require status checks to pass before merging (`CI / Frontend`, `CI / Backend MySQL`).
   - Do not allow bypassing the above settings.
   - Restrict force pushes and deletions.
2. **`develop`**:
   - Require a pull request before merging.
   - Require status checks to pass before merging.
   - Restrict force pushes.

---

## 3. Etiquetas Oficiales

| Etiqueta | Color sugerido | Uso |
|---|---|---|
| `feature` | `#2563EB` | Nueva funcionalidad |
| `bug` | `#D94848` | Corrección de defecto |
| `security` | `#0B1F3A` | Seguridad, JWT, bcrypt, RBAC, cifrado |
| `documentation` | `#64748B` | Manuales, arquitectura, matrices |
| `frontend` | `#3B82F6` | Interfaz React y responsive |
| `backend` | `#10B981` | API Express, controladores, servicios |
| `database` | `#D99122` | MySQL, Sequelize, migraciones, seeders |
| `ai` | `#7C3AED` | Agentes IA y adaptador proveedor |
| `iot` | `#0D9488` | Bodega Inteligente, ESP32, HX711 |
| `testing` | `#059669` | Jest, Supertest, RTL, QA |
| `deployment` | `#1E293B` | CI/CD, producción, respaldos |
| `priority-high` | `#B91C1C` | Prioridad alta MVP |
| `blocked` | `#991B1B` | Bloqueado por dependencia externa |

---

## 4. Milestones e Issues Planificados

- **M0 — Auditoría y arquitectura**: Auditoría inicial (`ESTADO_ACTUAL.md`), matrices de trazabilidad (44 mockups y RF/RNF/HU), plantillas GitHub, estructura `backend/` y pipelines CI.
- **M1 — Base de datos y autenticación**: Esquema MySQL 3FN (26 tablas), migraciones/seeders, registro de empresa, login JWT/bcrypt, recuperación de contraseña, RBAC de 5 roles y aislamiento multiempresa.
- **M2 — Núcleo de inventario**: Categorías, ubicaciones, productos con baja lógica y QR/SKU, existencias por ubicación, Kardex transaccional anti-negativos con idempotencia y escáner QR/barras.
- **M3 — Dashboard y operaciones**: Dashboards diferenciados por los 5 roles, proveedores y órdenes de reposición con aprobación humana, alertas sin duplicados y reportes exportables.
- **M4 — IA e integraciones**: Adaptador DeepSeek, 8 agentes backend auditados (`AG-01` a `AG-08`), integración BCCR y Open Food Facts con caché y logs.
- **M5 — Bodega Inteligente y gobernanza**: Piloto ESP32/HX711/cámara con calibración y revisión humana, Ley N.° 8968 (privacidad, términos, consentimientos, solicitud de supresión) y 3 workflows n8n (`WF-01` a `WF-03`).
- **M6 — QA y producción**: Suite completa T-01 a T-12, validación visual/responsive contra los 44 mockups, guía de producción y `release/v1.0.0`.

---

## 5. Script `gh` de Inicialización (cuando el usuario autentique `gh auth login`)

```powershell
# Autenticarse primero:
gh auth login

# Crear etiquetas oficiales
$labels = @(
  @{name="feature"; color="2563EB"},
  @{name="bug"; color="D94848"},
  @{name="security"; color="0B1F3A"},
  @{name="documentation"; color="64748B"},
  @{name="frontend"; color="3B82F6"},
  @{name="backend"; color="10B981"},
  @{name="database"; color="D99122"},
  @{name="ai"; color="7C3AED"},
  @{name="iot"; color="0D9488"},
  @{name="testing"; color="059669"},
  @{name="deployment"; color="1E293B"},
  @{name="priority-high"; color="B91C1C"},
  @{name="blocked"; color="991B1B"}
)
foreach ($l in $labels) {
  gh label create $l.name --color $l.color --force
}
```
