class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, details = null, code = 'BAD_REQUEST') {
    return new AppError(message, 400, code, details);
  }

  static unauthorized(message = 'No autorizado. Inicie sesión nuevamente.', code = 'UNAUTHORIZED') {
    return new AppError(message, 401, code);
  }

  static forbidden(message = 'Acceso denegado. No tiene permisos para esta operación.', code = 'FORBIDDEN') {
    return new AppError(message, 403, code);
  }

  static notFound(message = 'Recurso no encontrado.', code = 'NOT_FOUND') {
    return new AppError(message, 404, code);
  }

  static conflict(message, details = null, code = 'CONFLICT') {
    return new AppError(message, 409, code, details);
  }

  static unprocessable(message, details = null, code = 'VALIDATION_ERROR') {
    return new AppError(message, 422, code, details);
  }
}

module.exports = AppError;
