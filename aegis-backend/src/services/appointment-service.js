const crypto = require('node:crypto');

class AppointmentService {
  constructor({ appointmentRepository, scheduleRepository }) {
    this.appointmentRepository = appointmentRepository;
    this.scheduleRepository = scheduleRepository;
  }

  async getAppointmentsForPatient(patientId) {
    return await this.appointmentRepository.findByPatientId(patientId);
  }

  async getAvailableSlots(doctorId, date) {
    const schedules = await this.scheduleRepository.findByDoctorId(doctorId);
    if (!schedules || schedules.length === 0) {
      return [];
    }
    const schedule = schedules[0];
    const existingAppointments = await this.appointmentRepository.findByDoctorAndDate(doctorId, date);
    
    // Create an array of tokens from 1 to tokenLimit
    const slots = [];
    for (let i = 1; i <= schedule.tokenLimit; i++) {
      const isBooked = existingAppointments.some(appt => appt.tokenNumber === i && appt.status !== 'cancelled');
      slots.push({
        tokenNumber: i,
        available: !isBooked,
        label: `Token ${i}`
      });
    }
    return slots;
  }

  async bookAppointment(payload) {
    // 1. Get doctor's schedule to know the limits
    const schedules = await this.scheduleRepository.findByDoctorId(payload.doctorId);
    if (!schedules || schedules.length === 0) {
      throw new Error('Doctor has no available schedule.');
    }
    const schedule = schedules[0]; // Assuming 1 schedule per doctor for phase 1

    // 2. Count existing appointments for this doctor on the date
    const existingAppointments = await this.appointmentRepository.findByDoctorAndDate(
      payload.doctorId, 
      payload.appointmentDate
    );

    if (existingAppointments.length >= schedule.tokenLimit) {
      throw new Error('All slots are booked for this date.');
    }

    if (!payload.tokenNumber) {
      throw new Error('A specific token number must be selected.');
    }

    const isTokenTaken = existingAppointments.some(appt => appt.tokenNumber === payload.tokenNumber && appt.status !== 'cancelled');
    if (isTokenTaken) {
      throw new Error(`Token ${payload.tokenNumber} is already booked.`);
    }

    const nextToken = payload.tokenNumber;

    // 4. Create appointment
    const appointment = await this.appointmentRepository.create({
      id: crypto.randomUUID(),
      patientId: payload.patientId,
      doctorId: payload.doctorId,
      appointmentDate: payload.appointmentDate,
      tokenNumber: nextToken,
      status: 'booked'
    });

    return appointment;
  }
}

module.exports = { AppointmentService };
