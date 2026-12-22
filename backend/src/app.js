const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Trust proxy headers when deployed behind Render / Nginx
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// Configure CORS securely
const normalizeOrigin = (value) => value.trim().replace(/\/+$/, '');

const allowedOrigins = env.frontendUrl
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  const normalized = normalizeOrigin(origin);
  if (allowedOrigins.includes(normalized)) return true;

  // Always allow Netlify deploy previews for this site
  if (/^https:\/\/deploy-preview-\d+--groupsync-gqtq\.netlify\.app$/i.test(normalized)) {
    return true;
  }

  // Allow Netlify deploy previews for any configured *.netlify.app origin
  for (const allowed of allowedOrigins) {
    if (allowed.endsWith('.netlify.app')) {
      const siteUrl = new URL(allowed);
      const escapedHost = siteUrl.hostname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const previewRegex = new RegExp(`^https://[a-z0-9-]+--${escapedHost}$`, 'i');
      if (previewRegex.test(normalized)) return true;
    }
  }

  return false;
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (isAllowedOrigin(origin) || env.nodeEnv === 'development') {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsing
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Logging (skip in test mode)
if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

// Global API rate limiter
app.use('/api', apiLimiter);

// API Routes
app.use('/api', routes);

// Root info route
app.get('/', (_req, res) => {
  res.json({
    success: true,
    message: 'Welcome to the GroupSync API. Use /api/health to verify service status.',
  });
});

// Centralized Error Handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
