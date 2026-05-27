const crypto = require('node:crypto');

class ScheduleService {
  constructor({ scheduleRepository }) {
    this.scheduleRepository = scheduleRepository;
  }

  async getSchedulesByDoctor(doctorId) {
    return await this.scheduleRepository.findByDoctorId(doctorId);
  }

  async addSchedule(payload) {
    return await this.scheduleRepository.create({
      id: crypto.randomUUID(), // Assuming crypto is imported or we use uuid
      doctorId: payload.doctorId,
      startTime: payload.startTime,
      endTime: payload.endTime,
      intervalMinutes: payload.intervalMinutes,
      tokenLimit: payload.tokenLimit
    });
  }
}

module.exports = { ScheduleService };
