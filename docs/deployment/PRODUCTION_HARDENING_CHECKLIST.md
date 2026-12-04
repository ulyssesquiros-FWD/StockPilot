# Lista de endurecimiento para producción

- [ ] `NODE_ENV=production`; `env.assertProductionSecurity()` pasa al arrancar.
- [ ] `JWT_SECRET` aleatorio (≥ 32 caracteres) y `IOT_SHARED_PEPPER` único (≥ 24).
- [ ] `APP_URL` y `CORS_ORIGINS` con HTTPS, sin `*`.
- [ ] MySQL con usuario dedicado (no `root`), `DB_PASSWORD` ≥ 12 caracteres, `DB_SSL=true` y certificado verificado.
- [ ] SMTP configurado (`SMTP_HOST`, `EMAIL_FROM`) para recuperación de contraseña e invitaciones.
- [ ] `N8N_WEBHOOK_SECRET` (≥ 24) solo si `N8N_WEBHOOK_ENABLED=true`.
- [ ] `AI_API_KEY` y `AI_MODEL` solo si `AI_ENABLED=true`; definir `AI_DAILY_TENANT_QUOTA`.
- [ ] Ejecutar `db:migrate` (aditivo) tras respaldo; **no** ejecutar el seeder demo (`ALLOW_DEMO_SEED` sin definir).
- [ ] Crear el primer admin con `backend/scripts/bootstrap-admin.js`.
- [ ] Probes: `/api/v1/health/live` y `/api/v1/health/ready` (`infrastructure/monitoring/healthcheck-probe.sh`).
- [ ] TLS en el proxy (`infrastructure/nginx/nginx.ssl.conf`, certificados en `/etc/nginx/certs`).
- [ ] `npm audit --omit=dev` en raíz y `backend/` sin críticos/altos.
- [ ] Respaldo y restauración probados (`docs/deployment/BACKUP_AND_RESTORE.md`).

Pendientes fuera del alcance de esta fase: credenciales reales de BCCR, DeepSeek en producción, hardware ESP32, revisión legal de políticas y despliegue real de los contenedores (los Dockerfile no se construyeron aquí).
