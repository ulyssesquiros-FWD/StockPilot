const env = require('../../config/env');
const logger = require('../../utils/logger');

let nodemailerModule = null;
function getNodemailer() {
  if (!nodemailerModule) {
    // Lazy-loaded so tests and non-SMTP paths remain lightweight
    nodemailerModule = require('nodemailer');
  }
  return nodemailerModule;
}

const testOutbox = [];

function getEmailRuntimeConfig(runtimeEnv = process.env) {
  const host = String(runtimeEnv.SMTP_HOST !== undefined ? runtimeEnv.SMTP_HOST : (env.email?.host || '')).trim();
  const port = Number.parseInt(runtimeEnv.SMTP_PORT !== undefined ? runtimeEnv.SMTP_PORT : (env.email?.port || 587), 10) || 587;
  const secureRaw = runtimeEnv.SMTP_SECURE !== undefined ? runtimeEnv.SMTP_SECURE : String(Boolean(env.email?.secure));
  const secure = secureRaw === 'true' || port === 465;
  const user = String(runtimeEnv.SMTP_USER !== undefined ? runtimeEnv.SMTP_USER : (env.email?.user || '')).trim();
  const password = String(runtimeEnv.SMTP_PASSWORD !== undefined ? runtimeEnv.SMTP_PASSWORD : (env.email?.password || '')).trim();
  const from = String(runtimeEnv.EMAIL_FROM !== undefined ? runtimeEnv.EMAIL_FROM : (env.email?.from || '')).trim();
  const appUrl = String(runtimeEnv.APP_URL !== undefined ? runtimeEnv.APP_URL : (env.email?.appUrl || 'http://localhost:5173')).trim().replace(/\/+$/, '');
  const passwordResetTtlMinutes = Number.parseInt(
    runtimeEnv.PASSWORD_RESET_TTL_MINUTES !== undefined ? runtimeEnv.PASSWORD_RESET_TTL_MINUTES : (env.email?.passwordResetTtlMinutes || 15),
    10
  ) || 15;

  return {
    host,
    port,
    secure,
    user,
    password,
    from,
    appUrl,
    passwordResetTtlMinutes: Math.max(5, Math.min(120, passwordResetTtlMinutes))
  };
}

function isSmtpConfigured(runtimeEnv = process.env) {
  const cfg = getEmailRuntimeConfig(runtimeEnv);
  return Boolean(cfg.host && cfg.from && Number.isFinite(cfg.port));
}

function clearTestOutbox() {
  testOutbox.length = 0;
}

function getTestOutbox() {
  return [...testOutbox];
}

function getLastTestEmail(recipientEmail = null) {
  const list = recipientEmail
    ? testOutbox.filter(m => String(m.to).toLowerCase() === String(recipientEmail).toLowerCase())
    : testOutbox;
  return list.length > 0 ? list[list.length - 1] : null;
}

async function sendEmail({ to, subject, html, text, meta = {} }) {
  const cfg = getEmailRuntimeConfig(process.env);
  const isTest = process.env.NODE_ENV === 'test' && process.env.FORCE_REAL_SMTP !== 'true';

  if (isTest) {
    const entry = {
      to: String(to).trim().toLowerCase(),
      subject,
      html,
      text,
      meta: { ...meta },
      configured: isSmtpConfigured(process.env),
      sentAt: new Date().toISOString()
    };
    testOutbox.push(entry);
    if (testOutbox.length > 100) testOutbox.shift();
    return {
      sent: isSmtpConfigured(process.env) || process.env.DISABLE_TEST_OUTBOX !== 'true',
      configured: isSmtpConfigured(process.env),
      transport: 'test_outbox'
    };
  }

  if (!isSmtpConfigured(process.env)) {
    logger.warn('SMTP not configured; outbound email skipped', {
      template: meta.template || 'generic',
      configured: false
    });
    return {
      sent: false,
      configured: false,
      reason: 'SMTP_NOT_CONFIGURED'
    };
  }

  try {
    const nodemailer = getNodemailer();
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      ...(cfg.user && cfg.password ? { auth: { user: cfg.user, pass: cfg.password } } : {}),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });

    await transporter.sendMail({
      from: cfg.from,
      to,
      subject,
      text,
      html
    });

    return {
      sent: true,
      configured: true,
      transport: 'smtp'
    };
  } catch (err) {
    logger.error('SMTP email delivery failed', {
      template: meta.template || 'generic',
      error: err.message
    });
    return {
      sent: false,
      configured: true,
      reason: 'SMTP_DELIVERY_FAILED'
    };
  }
}

module.exports = {
  getEmailRuntimeConfig,
  isSmtpConfigured,
  sendEmail,
  clearTestOutbox,
  getTestOutbox,
  getLastTestEmail
};
