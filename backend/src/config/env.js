const dotenv = require('dotenv');

dotenv.config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'test-jwt-secret-key-for-unit-tests-only' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};

if (!env.jwtSecret && env.nodeEnv === 'production') {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

if (!env.jwtSecret) {
  console.warn('Warning: JWT_SECRET not set. Using insecure fallback for local development only.');
  env.jwtSecret = 'groupsync-local-dev-secret-change-me-immediately';
}

module.exports = env;
