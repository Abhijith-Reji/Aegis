const { UnauthorizedError } = require('../utils/errors');

function authenticate(authService) {
  return (request, response, next) => {
    try {
      const authorizationHeader = request.headers.authorization;

      if (!authorizationHeader?.startsWith('Bearer ')) {
        throw new UnauthorizedError('Authentication token is missing.');
      }

      const token = authorizationHeader.slice(7).trim();
      request.auth = authService.verifyAccessToken(token);

      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  authenticate,
};
