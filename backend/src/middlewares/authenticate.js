const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const models = require('../models');
const AppError = require('../utils/AppError');

const SERVICE_KEY_HEADER = 'x-stockpilot-service-key';

// Compara por hash SHA-256 para que timingSafeEqual reciba longitudes iguales.
function secretsMatch(provided, expected) {
  const a = crypto.createHash('sha256').update(String(provided)).digest();
  const b = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

// Resuelve la identidad de la cuenta de servicio (n8n) por clave de larga duración.
// La cuenta sigue sujeta a estado de usuario y membresía activa; solo omite la sesión por JWT.
function resolveServiceAccountPayload(providedKey) {
  const cfg = env.getServiceAccountConfig(process.env);
  if (!cfg.enabled || !secretsMatch(providedKey, cfg.apiKey)) {
    throw AppError.unauthorized('Clave de servicio inválida.', 'SERVICE_KEY_INVALID');
  }
  return { sub: cfg.userId, businessId: cfg.businessId, jti: null, serviceAccount: true };
}

function parseCookieHeader(cookieHeader = '') {
  const cookies = {};
  if (!cookieHeader) return cookies;
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function isMutatingMethod(method) {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(method || '').toUpperCase());
}

function validateCsrfForCookieAuth(req) {
  if (!isMutatingMethod(req.method)) return;
  const xRequestedWith = String(req.headers['x-requested-with'] || '');
  const csrfHeader = String(req.headers['x-csrf-token'] || '');
  const cookies = parseCookieHeader(req.headers.cookie);
  const csrfCookie = String(cookies.sp_csrf_token || '');

  const hasCustomHeader = xRequestedWith === 'StockPilotHttpClient' || (csrfCookie && csrfHeader && csrfHeader === csrfCookie);
  if (!hasCustomHeader) {
    throw AppError.forbidden('Validación CSRF requerida para sesión por cookie.', 'CSRF_VALIDATION_FAILED');
  }

  const origin = req.headers.origin;
  if (origin && !env.corsOrigins.includes(origin) && !env.corsOrigins.includes('*')) {
    throw AppError.forbidden('Origen de solicitud no autorizado.', 'CSRF_ORIGIN_FORBIDDEN');
  }
}

async function authenticate(req, res, next) {
  try {
    let token = null;
    let authViaCookie = false;

    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    } else if (req.headers.cookie) {
      const cookies = parseCookieHeader(req.headers.cookie);
      if (cookies.sp_access_token) {
        token = cookies.sp_access_token;
        authViaCookie = true;
      }
    }

    const serviceKey = req.headers[SERVICE_KEY_HEADER];
    let payload;

    if (serviceKey !== undefined && !token) {
      payload = resolveServiceAccountPayload(String(serviceKey));
    } else {
      if (!token) {
        throw AppError.unauthorized('Token de autenticación requerido.');
      }

      if (authViaCookie) {
        validateCsrfForCookieAuth(req);
      }

      payload = jwt.verify(token, env.jwt.secret, {
        algorithms: ['HS256'],
        issuer: env.jwt.issuer,
        audience: env.jwt.audience
      });

      const session = await models.UserSession.findOne({
        where: { token_jti: payload.jti }
      });

      if (!session || session.revoked_at || new Date(session.expires_at) <= new Date()) {
        throw AppError.unauthorized('La sesión ha expirado o fue cerrada.');
      }
    }

    const user = await models.User.findByPk(payload.sub);
    if (!user || user.status !== 'active') {
      throw AppError.unauthorized('La cuenta de usuario no está activa.');
    }

    const membership = await models.BusinessUserRole.findOne({
      where: {
        user_id: user.id,
        business_id: payload.businessId,
        status: 'active'
      },
      include: [
        { model: models.Business, as: 'business' },
        {
          model: models.Role,
          as: 'role',
          include: [{ model: models.Permission, as: 'permissions', through: { attributes: [] } }]
        }
      ]
    });

    if (!membership || !membership.business || membership.business.status !== 'active') {
      throw AppError.forbidden('El usuario no tiene membresía activa en la empresa seleccionada.');
    }

    const effectiveName = membership.member_display_name || user.full_name;
    req.user = {
      id: user.id,
      fullName: effectiveName,
      email: user.email,
      businessId: membership.business_id,
      businessName: membership.business.name,
      role: membership.role.code,
      roleName: membership.role.name,
      permissions: (membership.role.permissions || []).map(p => p.code),
      jti: payload.jti
    };
    // Always enforce tenant from verified JWT membership, never from client body/query
    req.tenantId = membership.business_id;

    next();
  } catch (err) {
    next(err);
  }
}

module.exports = authenticate;
module.exports.parseCookieHeader = parseCookieHeader;
