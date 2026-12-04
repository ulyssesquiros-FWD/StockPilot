const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseIntOr = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseIntOr(process.env.PORT, 4000),
  db: {
    dialect: process.env.DB_DIALECT || 'mysql',
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseIntOr(process.env.DB_PORT, 3306),
    name: process.env.DB_NAME || 'stockpilot_db',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    storage: process.env.DB_STORAGE || ':memory:'
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'stockpilot_dev_secret_key_change_in_production_32chars',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h'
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
  iotSharedPepper: process.env.IOT_SHARED_PEPPER || 'stockpilot_dev_iot_pepper',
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

env.assertProductionSecurity = function assertProductionSecurity(runtimeEnv = process.env) {
  if ((runtimeEnv.NODE_ENV || env.nodeEnv) !== 'production') return true;

  const issues = [];
  const jwtSecret = runtimeEnv.JWT_SECRET || '';
  const iotPepper = runtimeEnv.IOT_SHARED_PEPPER || '';
  const corsRaw = runtimeEnv.CORS_ORIGINS || '';

  if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.includes('change_me') || jwtSecret.includes('dev_secret')) {
    issues.push('JWT_SECRET debe ser una clave segura de al menos 32 caracteres en producción.');
  }
  if (!iotPepper || iotPepper.includes('change_me') || iotPepper.includes('dev_iot')) {
    issues.push('IOT_SHARED_PEPPER debe configurarse con un secreto único en producción.');
  }
  if (!corsRaw || corsRaw.includes('*')) {
    issues.push('CORS_ORIGINS debe restringirse a orígenes explícitos (sin comodín "*") en producción.');
  }

  if (issues.length > 0) {
    throw new Error(`Configuración insegura para NODE_ENV=production: ${issues.join(' ')}`);
  }
  return true;
};

module.exports = env;
