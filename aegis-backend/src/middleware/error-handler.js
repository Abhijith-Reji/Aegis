const { AppError } = require('../utils/errors');

function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      details: error.details ?? undefined,
      message: error.message,
    });
    return;
  }

  console.error('Unexpected backend error.', error);

  response.status(500).json({
    message:
      process.env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : error.message || 'An unexpected server error occurred.',
  });
}

module.exports = {
  errorHandler,
};
