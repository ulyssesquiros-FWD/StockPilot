# Autenticación y sesiones

## Cookies emitidas en login/registro/refresh
| Cookie | HttpOnly | Ruta | Duración |
|---|---|---|---|
| `sp_access_token` | Sí | `/api/v1` | 8 h |
| `sp_refresh_token` | Sí | `/api/v1/auth` | 7 días |
| `sp_csrf_token` | No | `/` | 8 h |

`secure` se activa cuando `NODE_ENV=production`; `sameSite=lax`.

## CSRF
Las peticiones que mutan datos y se autentican solo por cookie exigen `X-Requested-With: StockPilotHttpClient` o `X-CSRF-Token` coincidente, además de validar `Origin` contra `CORS_ORIGINS`. Las peticiones con `Authorization: Bearer` no requieren este control.

## Refresh
`POST /api/v1/auth/refresh` rota el refresh token. Reusar un token ya rotado revoca todas las sesiones activas del usuario y responde `401 REFRESH_TOKEN_REUSED`.

## Cambio de contraseña
`POST /api/v1/auth/change-password` revoca las demás sesiones y deja vigente la actual.

## Revocación
- `DELETE /api/v1/auth/sessions/:id`
- `POST /api/v1/auth/sessions/revoke-all`

## Frontend
El token de acceso vive solo en memoria (`frontend/src/services/api.js`). En `localStorage` solo se guarda el perfil sin token.

Pruebas: `backend/src/tests/security_p1_auth_sessions_multitenancy.integration.test.js`, `frontend/src/tests/auth.test.js`.
