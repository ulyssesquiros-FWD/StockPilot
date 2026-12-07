const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const apiRateLimiter = rateLimit({
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'RATE_LIMIT_EXCEEDED',
    message: 'Demasiadas solicitudes. Por favor intente nuevamente en unos minutos.'
  }
});

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'AUTH_RATE_LIMIT',
    message: 'Demasiados intentos de autenticación. Espere unos minutos antes de reintentar.'
  }
});

const iotRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'IOT_RATE_LIMIT',
    message: 'Límite de eventos IoT excedido temporalmente.'
  }
});

const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  message: {
    success: false,
    code: 'AI_RATE_LIMIT',
    message: 'Límite de consultas a los agentes de IA alcanzado temporalmente. Espere unos minutos.'
  }
});

const exchangeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest && process.env.FORCE_EXCHANGE_RATE_LIMIT !== 'true',
  message: {
    success: false,
    code: 'EXCHANGE_RATE_LIMIT',
    message: 'Demasiadas actualizaciones manuales de tipo de cambio. Utilice los datos en caché o espere unos minutos.'
  }
});

const n8nWebhookRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest && process.env.FORCE_N8N_RATE_LIMIT !== 'true',
  message: {
    success: false,
    code: 'N8N_WEBHOOK_RATE_LIMIT',
    message: 'Límite de solicitudes al webhook n8n excedido temporalmente.'
  }
});

const reportRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest && process.env.FORCE_REPORT_RATE_LIMIT !== 'true',
  message: {
    success: false,
    code: 'REPORT_RATE_LIMIT',
    message: 'Límite de generación de reportes alcanzado temporalmente. Espere unos minutos.'
  }
});

module.exports = {
  apiRateLimiter,
  authRateLimiter,
  iotRateLimiter,
  aiRateLimiter,
  exchangeRateLimiter,
  n8nWebhookRateLimiter,
  reportRateLimiter
};
