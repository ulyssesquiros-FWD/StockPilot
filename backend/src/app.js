const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const AppError = require('./utils/AppError');
const requestContext = require('./middlewares/requestContext');
const { apiRateLimiter } = require('./middlewares/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const apiV1Routes = require('./routes');

function noStoreCache(req, res, next) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
}

function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestContext);
  app.use(
    helmet({
      frameguard: { action: 'deny' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"]
        }
      },
      crossOriginResourcePolicy: {
        policy: env.isProduction && env.corsOrigins.length > 0 ? 'cross-origin' : 'same-origin'
      }
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes(origin) || env.corsOrigins.includes('*')) {
          return callback(null, true);
        }
        return callback(AppError.forbidden('Origen CORS no autorizado.', 'CORS_ORIGIN_FORBIDDEN'));
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.get('/health', (req, res) => {
    res.redirect(307, '/api/v1/health');
  });

  app.use('/api/v1/auth', noStoreCache);
  app.use('/api/v1/users', noStoreCache);
  app.use('/api/v1/governance', noStoreCache);
  app.use('/api/v1/reports', noStoreCache);
  app.use('/api/v1/ai', noStoreCache);

  app.use('/api/v1', apiRateLimiter, apiV1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
