const { getEmailRuntimeConfig, sendEmail } = require('./emailService');
const { escapeEmailHtml, renderEmailShell } = require('./emailTemplates');

async function sendPasswordResetEmail({ to, fullName, rawToken, expiresMinutes }) {
  const cfg = getEmailRuntimeConfig(process.env);
  const ttl = expiresMinutes || cfg.passwordResetTtlMinutes;
  const resetUrl = `${cfg.appUrl}/restablecer-contrasena?token=${encodeURIComponent(rawToken)}`;
  const safeName = escapeEmailHtml(fullName || 'usuario');
  const safeUrl = escapeEmailHtml(resetUrl);

  const html = renderEmailShell({
    title: 'Restablecimiento de contraseña — StockPilot',
    previewText: `Solicitud de cambio de contraseña (válido por ${ttl} minutos).`,
    bodyHtml: `
      <h2 style="margin:0 0 12px;font-size:18px;color:#0B1F3A;">Hola, ${safeName}</h2>
      <p style="margin:0 0 12px;">Recibimos una solicitud para restablecer la contraseña de tu cuenta en StockPilot.</p>
      <p style="margin:0 0 18px;">Este enlace es de un solo uso y expirará en <strong>${ttl} minutos</strong>:</p>
      <p style="margin:0 0 20px;">
        <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#2563EB;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:700;">
          Restablecer contraseña
        </a>
      </p>
      <p style="margin:0 0 10px;font-size:12.5px;color:#475569;">Si no solicitaste este cambio, puedes ignorar este correo de forma segura.</p>
    `,
    footerNote: `Este enlace caduca en ${ttl} minutos. Nunca compartas tokens de seguridad.`
  });

  const text = [
    `Hola, ${fullName || 'usuario'}.`,
    'Recibimos una solicitud para restablecer tu contraseña en StockPilot.',
    `Ingresa al siguiente enlace de un solo uso (válido por ${ttl} minutos):`,
    resetUrl,
    'Si no solicitaste este cambio, ignora este mensaje.'
  ].join('\n\n');

  return await sendEmail({
    to,
    subject: 'StockPilot — Instrucciones para restablecer tu contraseña',
    html,
    text,
    meta: {
      template: 'password_reset',
      // Only stored in local memory testOutbox during automated tests; never logged
      ...(process.env.NODE_ENV === 'test' ? { resetToken: rawToken, resetUrl } : {})
    }
  });
}

async function sendTenantInvitationEmail({ to, businessName, roleName, inviterName, rawToken, expiresHours = 72 }) {
  const cfg = getEmailRuntimeConfig(process.env);
  const acceptUrl = `${cfg.appUrl}/aceptar-invitacion?token=${encodeURIComponent(rawToken)}`;
  const safeBiz = escapeEmailHtml(businessName);
  const safeRole = escapeEmailHtml(roleName);
  const safeInviter = escapeEmailHtml(inviterName);
  const safeUrl = escapeEmailHtml(acceptUrl);

  const html = renderEmailShell({
    title: `Invitación a ${businessName} — StockPilot`,
    previewText: `Te invitaron a unirte a ${businessName} como ${roleName}.`,
    bodyHtml: `
      <h2 style="margin:0 0 12px;font-size:18px;color:#0B1F3A;">Invitación empresarial</h2>
      <p style="margin:0 0 12px;"><strong>${safeInviter}</strong> te invitó a unirte a la empresa <strong>${safeBiz}</strong> con el rol <strong>${safeRole}</strong>.</p>
      <p style="margin:0 0 18px;">Para proteger tu cuenta, debes confirmar explícitamente esta invitación antes de vincular la empresa:</p>
      <p style="margin:0 0 20px;">
        <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;background:#10B981;color:#FFFFFF;text-decoration:none;border-radius:8px;font-weight:700;">
          Aceptar invitación
        </a>
      </p>
      <p style="margin:0;font-size:12.5px;color:#475569;">La invitación expira en ${expiresHours} horas.</p>
    `,
    footerNote: 'StockPilot — Protección de membresías multiempresa'
  });

  const text = [
    `${inviterName} te invitó a unirte a ${businessName} (${roleName}) en StockPilot.`,
    `Acepta la invitación en (${expiresHours}h): ${acceptUrl}`
  ].join('\n\n');

  return await sendEmail({
    to,
    subject: `StockPilot — Invitación a ${businessName}`,
    html,
    text,
    meta: {
      template: 'tenant_invitation',
      ...(process.env.NODE_ENV === 'test' ? { invitationToken: rawToken, acceptUrl } : {})
    }
  });
}

module.exports = {
  sendPasswordResetEmail,
  sendTenantInvitationEmail
};
