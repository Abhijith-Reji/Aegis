const express = require('express');
const { authenticate } = require('../middleware/authenticate');

function createApiRouter({ doctorService, scheduleService, appointmentService, authService, patientRepository, settingsService }) {
  const router = express.Router();
  
  // Apply auth middleware to all these routes
  router.use(authenticate(authService));

  // Doctors
  router.get('/doctors', async (req, res, next) => {
    try {
      const doctors = await doctorService.getAllDoctors();
      res.json(doctors);
    } catch (error) { next(error); }
  });

  router.post('/doctors', async (req, res, next) => {
    try {
      const doctor = await doctorService.addDoctor(req.body);
      res.json(doctor);
    } catch (error) { next(error); }
  });

  // Schedules
  router.get('/schedules', async (req, res, next) => {
    try {
      const { doctorId } = req.query;
      const schedules = await scheduleService.getSchedulesByDoctor(doctorId);
      res.json(schedules);
    } catch (error) { next(error); }
  });

  router.post('/schedules', async (req, res, next) => {
    try {
      const schedule = await scheduleService.addSchedule(req.body);
      res.json(schedule);
    } catch (error) { next(error); }
  });

  // Appointments
  router.get('/appointments', async (req, res, next) => {
    try {
      // If patient, fetch for their own patientId
      // In a real app we derive patientId from req.auth.userId
      const { patientId } = req.query;
      const appointments = await appointmentService.getAppointmentsForPatient(patientId);
      res.json(appointments);
    } catch (error) { next(error); }
  });

  router.post('/appointments', async (req, res, next) => {
    try {
      const appointment = await appointmentService.bookAppointment(req.body);
      res.json(appointment);
    } catch (error) { next(error); }
  });

  router.get('/doctors/:doctorId/slots', async (req, res, next) => {
    try {
      const { doctorId } = req.params;
      const { date } = req.query;
      if (!date) {
        return res.status(400).json({ message: 'date query parameter is required' });
      }
      const slots = await appointmentService.getAvailableSlots(doctorId, date);
      res.json(slots);
    } catch (error) { next(error); }
  });

  router.get('/patients', async (req, res, next) => {
    try {
      // In a real app we'd paginate or filter, for phase 1 return all
      // The patientRepository needs a findAll or similar
      const patients = await patientRepository.findAll();
      res.json(patients);
    } catch (error) { next(error); }
  });

  router.post('/patients', async (req, res, next) => {
    try {
      // Only admins/staff should ideally do this, but for Phase 1 we'll allow authenticated users
      const { id, patientName, mobileNumber, gender, age, dob, bloodGroup, address, email, emergencyContact, maritalStatus, occupation, nationality } = req.body;
      const { randomUUID } = require('crypto');
      const patientId = id || randomUUID();
      const patient = await patientRepository.create({
        id: patientId,
        patientName,
        mobileNumber,
        gender,
        age,
        dob,
        bloodGroup,
        address,
        email,
        emergencyContact,
        maritalStatus,
        occupation,
        nationality,
        userId: null // Admin created walk-in patient, no associated user
      });
      res.json(patient);
    } catch (error) { next(error); }
  });

  router.get('/settings', async (req, res, next) => {
    try {
      const settings = await settingsService.getAllSettings();
      res.json(settings);
    } catch (error) { next(error); }
  });

  router.put('/settings', async (req, res, next) => {
    try {
      // Body should be an object of key-value pairs
      const updated = await settingsService.updateSettings(req.body);
      res.json(updated);
    } catch (error) { next(error); }
  });

  return router;
}

module.exports = { createApiRouter };
