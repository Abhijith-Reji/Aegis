const express = require('express');

const { authenticate } = require('../middleware/authenticate');
const { validateLoginPayload } = require('../utils/validation');

function createAuthRouter({ authService }) {
  const router = express.Router();

  router.get('/health', (request, response) => {
    response.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  router.post('/login', async (request, response, next) => {
    try {
      const credentials = validateLoginPayload(request.body);
      const session = await authService.login(credentials);

      response.json(session);
    } catch (error) {
      next(error);
    }
  });

  router.post('/register', async (request, response, next) => {
    try {
      // Assuming validation is handled or simplistic for now
      const payload = request.body;
      const session = await authService.registerPatient(payload);
      response.json(session);
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', authenticate(authService), async (request, response, next) => {
    try {
      const user = await authService.getCurrentUser(request.auth.userId);

      response.json({ user });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createAuthRouter,
};
