const ApiError = require('../utils/ApiError');
const { sendError } = require('../utils/response');
const env = require('../config/env');

const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `API endpoint not found: ${req.method} ${req.originalUrl}`));
};

const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'An unexpected server error occurred.';
  let errors = err.errors || null;

  // Handle Prisma known request errors cleanly
  if (err.code === 'P2002') {
    statusCode = 409;
    const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
    if (target && target.includes('userId')) {
      message = 'This student already belongs to another group.';
    } else if (target && target.includes('email')) {
      message = 'An account with this email address already exists.';
    } else if (target && target.includes('studentId')) {
      message = 'An account with this student ID already exists.';
    } else if (target && target.includes('assignmentId') && target.includes('groupId')) {
      message = 'This assignment has already been submitted by the group.';
    } else {
      message = 'A record with these unique details already exists.';
    }
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'The requested record was not found.';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Invalid reference to a related record.';
  } else if (
    err.name === 'PrismaClientInitializationError' ||
    err.code === 'P1001' ||
    err.code === 'P1002'
  ) {
    statusCode = 503;
    message = 'Database service is unavailable. Please ensure PostgreSQL is running and DATABASE_URL in backend/.env is valid.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Your session has expired. Please log in again.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload.';
  }

  if (env.nodeEnv !== 'production' && statusCode >= 500) {
    console.error('[ServerError]', err);
  }

  if (env.nodeEnv === 'production' && statusCode >= 500 && !err.isOperational) {
    message = 'Internal server error. Please try again later.';
    errors = null;
  }

  return sendError(res, message, statusCode, errors);
};

module.exports = { notFoundHandler, errorHandler };
