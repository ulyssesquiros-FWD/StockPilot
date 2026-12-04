# Gestión de secretos

- Los secretos viven solo en `backend/.env` (ignorado por Git). Plantilla: `backend/.env.example`.
- Nunca se incrustan contraseñas de demostración en el bundle del frontend: `LoginPage.jsx` solo muestra correos si `VITE_ENABLE_DEMO_HINTS=true`.
- Variables críticas: `JWT_SECRET`, `IOT_SHARED_PEPPER`, `DB_PASSWORD`, `N8N_WEBHOOK_SECRET`, `AI_API_KEY`, `SMTP_*`, `BCCR_*`.
- En producción, `env.assertProductionSecurity()` se ejecuta al arrancar y rechaza valores por defecto, `DB_USER=root`, `DB_SSL` desactivado y CORS sin HTTPS.
- `backend/scripts/bootstrap-admin.js` crea el primer administrador desde variables `BOOTSTRAP_*` y exige contraseña de al menos 12 caracteres.
- Firmware: `iot/firmware/esp32_stockpilot_pilot/config.h` está en `.gitignore`; usar `config.example.h`.
- Rotación: cambiar `JWT_SECRET` invalida todas las sesiones.
