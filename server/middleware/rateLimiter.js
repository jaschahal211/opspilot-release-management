const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const generalLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 10000 : env.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again later.',
    errors: [],
  },
});

const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.isTest ? 10000 : env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait a few minutes and try again.',
    errors: [],
  },
});

module.exports = { generalLimiter, authLimiter };
