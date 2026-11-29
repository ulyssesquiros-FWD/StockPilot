const jwt = require('jsonwebtoken');
const env = require('../config/env');
const models = require('../models');
const AppError = require('../utils/AppError');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw AppError.unauthorized('Token de autenticación requerido.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw AppError.unauthorized('Token de autenticación inválido.');
    }

    const payload = jwt.verify(token, env.jwt.secret);

    const session = await models.UserSession.findOne({
      where: { token_jti: payload.jti }
    });

    if (!session || session.revoked_at || new Date(session.expires_at) <= new Date()) {
      throw AppError.unauthorized('La sesión ha expirado o fue cerrada.');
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

    req.user = {
      id: user.id,
      fullName: user.full_name,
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
