const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseIntOr = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const decodeMultilineSecret = (raw) => String(raw || '').replace(/\\n/g, '\n').trim();

const resolveDbSslCa = () => {
  const plain = decodeMultilineSecret(process.env.DB_SSL_CA);
  if (plain) return plain;
  const b64 = String(process.env.DB_SSL_CA_BASE64 || '').trim();
  if (!b64) return '';
  try {
    return Buffer.from(b64, 'base64').toString('utf8').trim();
  } catch {
    return '';
  }
};

// Solo NODE_ENV explícitamente 'development' o 'test' relaja los secretos por defecto.
// Cualquier otro valor (incluido no definido) aplica las validaciones estrictas.
const isDevOrTestEnv = (value) => value === 'development' || value === 'test';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseIntOr(process.env.PORT, 4000),
  db: {
    dialect: process.env.DB_DIALECT || 'mysql',
    host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
    port: parseIntOr(process.env.DB_PORT || process.env.MYSQLPORT, 3306),
    name: process.env.DB_NAME || process.env.MYSQLDATABASE || 'stockpilot_db',
    user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
    password: process.env.DB_PASSWORD || process.env.MYSQLPASSWORD || '',
    storage: process.env.DB_STORAGE || ':memory:',
    ssl: process.env.DB_SSL === 'true',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    sslVerifyHostname: process.env.DB_SSL_VERIFY_HOSTNAME !== 'false',
    sslCa: resolveDbSslCa()
  },
  authCookieSameSite: (() => {
    const raw = String(process.env.AUTH_COOKIE_SAMESITE || 'lax').trim().toLowerCase();
    if (raw === 'none' && process.env.NODE_ENV === 'production') return 'none';
    if (raw === 'strict') return 'strict';
    return 'lax';
  })(),
  jwt: {
    // Fallback solo para desarrollo/pruebas explícitos. Sin NODE_ENV definido, JWT_SECRET es obligatorio.
    secret: process.env.JWT_SECRET || (isDevOrTestEnv(process.env.NODE_ENV) ? 'stockpilot_dev_secret_key_change_in_production_32chars' : ''),
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    issuer: process.env.JWT_ISSUER || 'stockpilot-api',
    audience: process.env.JWT_AUDIENCE || 'stockpilot-client'
  },
  email: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: parseIntOr(process.env.SMTP_PORT, 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    password: (process.env.SMTP_PASSWORD || '').trim(),
    from: (process.env.EMAIL_FROM || '').trim(),
    appUrl: (process.env.APP_URL || 'http://localhost:5173').trim(),
    passwordResetTtlMinutes: parseIntOr(process.env.PASSWORD_RESET_TTL_MINUTES, 15)
  },
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
  rateLimit: {
    windowMs: parseIntOr(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    max: parseIntOr(process.env.RATE_LIMIT_MAX, 300)
  },
  ai: {
    enabled: process.env.AI_ENABLED === 'true',
    provider: process.env.AI_PROVIDER || 'deepseek',
    model: process.env.AI_MODEL || '',
    apiKey: process.env.AI_API_KEY || '',
    baseUrl: process.env.AI_BASE_URL || 'https://api.deepseek.com',
    timeoutMs: parseIntOr(process.env.AI_TIMEOUT_MS, 30000),
    maxTokens: parseIntOr(process.env.AI_MAX_TOKENS, 800),
    maxConcurrent: parseIntOr(process.env.AI_MAX_CONCURRENT, 3)
  },
  exchangeRate: {
    provider: (process.env.EXCHANGE_RATE_PROVIDER || 'paginasweb').trim().toLowerCase(),
    apiUrl: (process.env.EXCHANGE_RATE_API_URL || 'https://tipodecambio.paginasweb.cr/api').trim(),
    referenceApiUrl: (process.env.EXCHANGE_RATE_REFERENCE_API_URL || 'https://api.frankfurter.dev/v2').trim(),
    timeoutMs: parseIntOr(process.env.EXCHANGE_RATE_TIMEOUT_MS, 8000),
    cacheTtlMinutes: parseIntOr(process.env.EXCHANGE_RATE_CACHE_TTL_MINUTES, 60),
    allowReferenceRate: process.env.EXCHANGE_RATE_ALLOW_REFERENCE_RATE !== 'false',
    maxRetries: parseIntOr(process.env.EXCHANGE_RATE_MAX_RETRIES, 1)
  },
  bccr: {
    email: process.env.BCCR_EMAIL || '',
    token: process.env.BCCR_TOKEN || '',
    nombre: process.env.BCCR_NOMBRE || 'StockPilot',
    timeoutMs: parseIntOr(process.env.BCCR_TIMEOUT_MS, 8000)
  },
  openFoodFacts: {
    baseUrl: process.env.OFF_BASE_URL || 'https://world.openfoodfacts.org/api/v2',
    timeoutMs: parseIntOr(process.env.OFF_TIMEOUT_MS, 8000)
  },
  // Fallback solo para desarrollo/pruebas explícitos. Sin NODE_ENV definido o en producción, IOT_SHARED_PEPPER es obligatorio.
  iotSharedPepper:
    process.env.IOT_SHARED_PEPPER ||
    (isDevOrTestEnv(process.env.NODE_ENV) ? 'stockpilot_dev_iot_pepper' : ''),
  n8nWebhookSecret: (process.env.N8N_WEBHOOK_SECRET || '').trim(),
  n8n: {
    enabled: process.env.N8N_WEBHOOK_ENABLED === 'true',
    requireHmac: process.env.N8N_REQUIRE_HMAC === 'true',
    replayWindowSeconds: parseIntOr(process.env.N8N_REPLAY_WINDOW_SECONDS, 300)
  }
};

env.getN8nConfig = function getN8nConfig(runtimeEnv = process.env) {
  const rawSecret = runtimeEnv.N8N_WEBHOOK_SECRET !== undefined
    ? runtimeEnv.N8N_WEBHOOK_SECRET
    : env.n8nWebhookSecret;
  const webhookSecret = String(rawSecret || '').trim();

  const rawEnabled = runtimeEnv.N8N_WEBHOOK_ENABLED;
  let enabled = false;
  if (rawEnabled === 'false') {
    enabled = false;
  } else if (rawEnabled === 'true') {
    enabled = true;
  } else {
    // Explicit fail-closed default: disabled unless explicitly enabled or secret is non-empty >= 16 chars
    enabled = webhookSecret.length >= 16;
  }

  const requireHmac = runtimeEnv.N8N_REQUIRE_HMAC !== undefined
    ? runtimeEnv.N8N_REQUIRE_HMAC === 'true'
    : env.n8n.requireHmac;

  const replayWindowSeconds = runtimeEnv.N8N_REPLAY_WINDOW_SECONDS !== undefined
    ? parseIntOr(runtimeEnv.N8N_REPLAY_WINDOW_SECONDS, 300)
    : env.n8n.replayWindowSeconds;

  return {
    enabled,
    webhookSecret,
    requireHmac,
    replayWindowSeconds: Math.max(30, replayWindowSeconds || 300)
  };
};

// Cuenta de servicio para workflows de n8n: clave de larga duración (no JWT de usuario que expira).
// Se activa solo con una clave de al menos 32 caracteres y un usuario/empresa de servicio explícitos.
env.getServiceAccountConfig = function getServiceAccountConfig(runtimeEnv = process.env) {
  const apiKey = String(runtimeEnv.N8N_SERVICE_API_KEY || '').trim();
  const userId = Number.parseInt(runtimeEnv.N8N_SERVICE_USER_ID || '', 10);
  const businessId = Number.parseInt(runtimeEnv.N8N_SERVICE_BUSINESS_ID || '', 10);
  const configured = apiKey.length > 0;
  const valid = apiKey.length >= 32 && Number.isInteger(userId) && userId > 0 && Number.isInteger(businessId) && businessId > 0;
  return { configured, valid, enabled: valid, apiKey, userId, businessId };
};

// Webhook de n8n para el flujo de eliminación de cuenta (WF-03). Opt-in: vacío = deshabilitado.
env.getDeletionWorkflowConfig = function getDeletionWorkflowConfig(runtimeEnv = process.env) {
  const url = String(runtimeEnv.N8N_DELETION_WEBHOOK_URL || '').trim();
  const secret = String(runtimeEnv.N8N_WEBHOOK_SECRET || '').trim();
  return { url, secret, enabled: Boolean(url) && secret.length >= 16 };
};

env.assertProductionSecurity = function assertProductionSecurity(runtimeEnv = process.env) {
  if (isDevOrTestEnv(runtimeEnv.NODE_ENV)) return true;

  const issues = [];
  const jwtSecret = String(runtimeEnv.JWT_SECRET || '');
  const iotPepper = String(runtimeEnv.IOT_SHARED_PEPPER || '');
  const corsRaw = String(runtimeEnv.CORS_ORIGINS || '');
  const appUrl = String(runtimeEnv.APP_URL || '').trim();
  const dbDialect = String(runtimeEnv.DB_DIALECT || env.db.dialect || 'mysql').trim().toLowerCase();
  const dbUser = String(runtimeEnv.DB_USER || '').trim();
  const dbPassword = String(runtimeEnv.DB_PASSWORD || '');
  const dbSsl = String(runtimeEnv.DB_SSL || '').trim().toLowerCase();
  const dbSslRejectUnauth = String(runtimeEnv.DB_SSL_REJECT_UNAUTHORIZED ?? 'true').trim().toLowerCase();

  if (
    !jwtSecret ||
    jwtSecret.length < 32 ||
    jwtSecret.includes('change_me') ||
    jwtSecret.includes('dev_secret') ||
    new Set(jwtSecret).size < 10
  ) {
    issues.push('JWT_SECRET debe ser una clave aleatoria de alta entropía con al menos 32 caracteres en producción.');
  }
  if (!iotPepper || iotPepper.length < 24 || iotPepper.includes('change_me') || iotPepper.includes('dev_iot')) {
    issues.push('IOT_SHARED_PEPPER debe configurarse con un secreto único de al menos 24 caracteres en producción.');
  }
  if (!corsRaw || corsRaw.includes('*')) {
    issues.push('CORS_ORIGINS debe restringirse a orígenes HTTPS explícitos (sin comodín "*") en producción.');
  } else {
    const origins = corsRaw.split(',').map(o => o.trim()).filter(Boolean);
    if (origins.length === 0 || origins.some(o => !/^https:\/\//i.test(o))) {
      issues.push('Todos los orígenes en CORS_ORIGINS deben usar HTTPS en producción.');
    }
  }
  if (!appUrl || !/^https:\/\//i.test(appUrl)) {
    issues.push('APP_URL debe configurarse con esquema HTTPS en producción.');
  }
  if (dbDialect !== 'mysql') {
    issues.push('DB_DIALECT debe ser mysql en producción.');
  }
  if (!dbUser || dbUser.toLowerCase() === 'root') {
    issues.push('DB_USER en producción debe ser una cuenta dedicada de mínimo privilegio (prohibido root).');
  }
  if (!dbPassword || dbPassword.length < 12) {
    issues.push('DB_PASSWORD debe configurarse con al menos 12 caracteres en producción.');
  }
  if (dbSsl !== 'true' || dbSslRejectUnauth === 'false') {
    issues.push('DB_SSL=true con verificación de certificado habilitada es obligatorio en producción.');
  }

  const n8nCfg = env.getN8nConfig(runtimeEnv);
  if (runtimeEnv.N8N_WEBHOOK_ENABLED === 'true' && (!n8nCfg.webhookSecret || n8nCfg.webhookSecret.length < 24)) {
    issues.push('N8N_WEBHOOK_SECRET (mín. 24 caracteres) es obligatorio cuando N8N_WEBHOOK_ENABLED=true.');
  }

  const serviceCfg = env.getServiceAccountConfig(runtimeEnv);
  if (serviceCfg.configured && !serviceCfg.valid) {
    issues.push('N8N_SERVICE_API_KEY (mín. 32 caracteres), N8N_SERVICE_USER_ID y N8N_SERVICE_BUSINESS_ID deben configurarse juntos.');
  }
  if (String(runtimeEnv.N8N_DELETION_WEBHOOK_URL || '').trim() && !env.getDeletionWorkflowConfig(runtimeEnv).enabled) {
    issues.push('N8N_DELETION_WEBHOOK_URL requiere N8N_WEBHOOK_SECRET (mín. 16 caracteres).');
  }

  if (runtimeEnv.AI_ENABLED === 'true' && (!String(runtimeEnv.AI_API_KEY || '').trim() || !String(runtimeEnv.AI_MODEL || '').trim())) {
    issues.push('AI_API_KEY y AI_MODEL son obligatorios cuando AI_ENABLED=true en producción.');
  }

  if (String(runtimeEnv.EXCHANGE_RATE_PROVIDER || '').toLowerCase() === 'bccr') {
    if (!String(runtimeEnv.BCCR_EMAIL || '').trim() || !String(runtimeEnv.BCCR_TOKEN || '').trim()) {
      issues.push('BCCR_EMAIL y BCCR_TOKEN son obligatorios cuando EXCHANGE_RATE_PROVIDER=bccr.');
    }
  }

  if (runtimeEnv.SMTP_ENABLED === 'true' || String(runtimeEnv.SMTP_HOST || '').trim()) {
    if (!String(runtimeEnv.SMTP_HOST || '').trim() || !String(runtimeEnv.EMAIL_FROM || '').trim()) {
      issues.push('SMTP_HOST y EMAIL_FROM son obligatorios cuando SMTP está habilitado.');
    }
  }

  const rateMax = Number.parseInt(runtimeEnv.RATE_LIMIT_MAX || String(env.rateLimit.max), 10);
  if (!Number.isFinite(rateMax) || rateMax <= 0) {
    issues.push('RATE_LIMIT_MAX debe ser un entero positivo en producción.');
  }

  if (issues.length > 0) {
    throw new Error(`Configuración insegura para NODE_ENV=production: ${issues.join(' ')}`);
  }
  return true;
};

module.exports = env;
