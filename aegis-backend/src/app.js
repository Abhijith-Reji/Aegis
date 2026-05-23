const cors = require('cors');
const express = require('express');

const { createAppPool } = require('../database/connections/app-pool');
const { UserRepository } = require('../database/repositories/user-repository');
const { loadConfig } = require('./config');
const { errorHandler } = require('./middleware/error-handler');
const { createAuthRouter } = require('./routes/auth-routes');
const { AuthService } = require('./services/auth-service');
const { ForbiddenError } = require('./utils/errors');

async function createApp() {
  const config = loadConfig();
  const appPool = createAppPool(config.database);
  const userRepository = new UserRepository(appPool);

  await appPool.query('SELECT 1');

  const authService = new AuthService({
    jwtExpiresIn: config.jwtExpiresIn,
    jwtSecret: config.jwtSecret,
    userRepository,
  });

  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          config.frontendOrigins.length === 0 ||
          config.frontendOrigins.includes(origin)
        ) {
          callback(null, true);
          return;
        }

        callback(new ForbiddenError(`Origin ${origin} is not allowed.`));
      },
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use((request, response, next) => {
    console.log(`${request.method} ${request.originalUrl}`);
    next();
  });

  app.use('/api', createAuthRouter({ authService }));

  app.use((request, response) => {
    response.status(404).json({
      message: `Route ${request.method} ${request.originalUrl} was not found.`,
    });
  });

  app.use(errorHandler);

  return {
    app,
    cleanup: () => appPool.end(),
    config,
  };
}

module.exports = {
  createApp,
};
