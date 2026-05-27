const cors = require('cors');
const express = require('express');

const { createAppPool } = require('../database/connections/app-pool');
const { UserRepository } = require('../database/repositories/user-repository');
const { PatientRepository } = require('../database/repositories/patient-repository');
const { DoctorRepository } = require('../database/repositories/doctor-repository');
const { ScheduleRepository } = require('../database/repositories/schedule-repository');
const { AppointmentRepository } = require('../database/repositories/appointment-repository');
const { SettingsRepository } = require('../database/repositories/settings-repository');

const { loadConfig } = require('./config');
const { errorHandler } = require('./middleware/error-handler');
const { createAuthRouter } = require('./routes/auth-routes');
const { createApiRouter } = require('./routes/api-routes');

const { AuthService } = require('./services/auth-service');
const { DoctorService } = require('./services/doctor-service');
const { ScheduleService } = require('./services/schedule-service');
const { AppointmentService } = require('./services/appointment-service');
const { SettingsService } = require('./services/settings-service');

const { ForbiddenError } = require('./utils/errors');

async function createApp() {
  const config = loadConfig();
  const appPool = createAppPool(config.database);
  
  const userRepository = new UserRepository(appPool);
  const patientRepository = new PatientRepository(appPool);
  const doctorRepository = new DoctorRepository(appPool);
  const scheduleRepository = new ScheduleRepository(appPool);
  const appointmentRepository = new AppointmentRepository(appPool);
  const settingsRepository = new SettingsRepository(appPool);

  await appPool.query('SELECT 1');

  const authService = new AuthService({
    jwtExpiresIn: config.jwtExpiresIn,
    jwtSecret: config.jwtSecret,
    userRepository,
    patientRepository,
  });

  const doctorService = new DoctorService({ doctorRepository });
  const scheduleService = new ScheduleService({ scheduleRepository });
  const appointmentService = new AppointmentService({ appointmentRepository, scheduleRepository });
  const settingsService = new SettingsService(settingsRepository);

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
  app.use('/api', createApiRouter({
    doctorService,
    scheduleService,
    appointmentService,
    authService,
    patientRepository,
    settingsService
  }));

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
