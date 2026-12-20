const ApiError = require('../utils/ApiError');

const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const formattedErrors = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    const firstMessage = formattedErrors[0]?.message || 'Validation failed.';
    return next(new ApiError(400, firstMessage, formattedErrors));
  }
  req[source] = result.data;
  next();
};

module.exports = validate;
