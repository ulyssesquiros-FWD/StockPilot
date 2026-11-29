const { ZodError } = require('zod');
const AppError = require('../utils/AppError');

function validate(schema, target = 'body') {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[target]);
      req[target] = parsed;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const details = err.issues.map(issue => ({
          path: issue.path.join('.'),
          message: issue.message
        }));
        return next(
          AppError.unprocessable('Datos de entrada inválidos.', details, 'VALIDATION_ERROR')
        );
      }
      return next(err);
    }
  };
}

module.exports = validate;
