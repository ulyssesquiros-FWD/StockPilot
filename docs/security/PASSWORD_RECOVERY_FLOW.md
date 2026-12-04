# Recuperación de contraseña

1. `POST /api/v1/auth/forgot-password` responde siempre `200` con el mismo mensaje, exista o no el correo (sin enumeración de cuentas).
2. Si la cuenta existe, se genera un token aleatorio de 32 bytes; solo se guarda su hash SHA-256 y expira en 15 minutos.
3. El token se envía por correo (`backend/src/services/email/passwordResetEmail.js`). **Nunca** se devuelve en la respuesta HTTP.
4. `GET /api/v1/auth/validate-reset-token` valida el enlace antes de mostrar el formulario.
5. `POST /api/v1/auth/reset-password` consume el token una sola vez, desbloquea la cuenta y revoca todas las sesiones.

En `NODE_ENV=test` el correo se guarda en un buzón en memoria para las pruebas. Si SMTP no está configurado en producción, la validación de arranque (`env.assertProductionSecurity`) lo reporta cuando `SMTP_HOST` está definido sin `EMAIL_FROM`.

Frontend: `/recuperar-contrasena` y `/restablecer-contrasena`.
