const { ZodError } = require('zod');
const env = require('../config/env');
const logger = require('../utils/logger');
const AppError = require('../utils/AppError');

function notFoundHandler(req, res, next) {
  next(AppError.notFound(`Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Error interno del servidor.';
  let details = err.details || null;

  if (err instanceof ZodError) {
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'Datos de entrada inválidos.';
    details = err.issues.map(i => ({ path: i.path.join('.'), message: i.message }));
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409;
    code = 'DUPLICATE_ENTRY';
    message = 'Ya existe un registro con los mismos identificadores únicos.';
    details = err.errors?.map(e => ({ field: e.path, message: e.message }));
  } else if (err.name === 'SequelizeValidationError') {
    statusCode = 422;
    code = 'MODEL_VALIDATION_ERROR';
    message = err.errors?.[0]?.message || 'Error de validación en base de datos.';
  } else if (err.name === 'SequelizeForeignKeyConstraintError') {
    statusCode = 409;
    code = 'FOREIGN_KEY_CONSTRAINT';
    message = 'La operación viola una restricción de integridad referencial.';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Sesión expirada o token inválido. Inicie sesión nuevamente.';
  }

  if (statusCode >= 500) {
    logger.error('Unhandled API error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode,
      code,
      message: err.message
    });
    if (env.isProduction) {
      message = 'Error interno del servidor. Contacte al administrador.';
      details = null;
    }
  }

  res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(details ? { details } : {}),
    requestId: req.requestId
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
