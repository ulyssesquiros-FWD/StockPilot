function escapeEmailHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderEmailShell({ title, previewText, bodyHtml, footerNote }) {
  const safeTitle = escapeEmailHtml(title);
  const safeFooter = escapeEmailHtml(footerNote || 'Mensaje automático de seguridad — StockPilot SaaS');
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:24px;background:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <div style="display:none;max-height:0;overflow:hidden;">${escapeEmailHtml(previewText || title)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:12px;border:1px solid #E2E8F0;overflow:hidden;">
    <tr>
      <td style="background:#0B1F3A;padding:20px 24px;color:#FFFFFF;">
        <div style="font-size:18px;font-weight:800;letter-spacing:-0.3px;">StockPilot</div>
        <div style="font-size:12px;color:#94A3B8;margin-top:2px;">Gestión Empresarial de Inventarios</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;font-size:14px;line-height:1.6;color:#1E293B;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
        ${safeFooter}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

module.exports = {
  escapeEmailHtml,
  renderEmailShell
};
