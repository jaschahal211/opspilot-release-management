const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const { generalLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser requests (Postman, curl, supertest) and configured origins
      if (!origin || env.clientOrigins.includes(origin) || (!env.isProd && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not permitted by CORS policy.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (!env.isTest) {
  app.use(morgan(env.isProd ? 'combined' : 'dev'));
}

app.use('/api', generalLimiter, routes);

app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'OpsPilot API is running. Use /api/health to check service status.',
  });
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
