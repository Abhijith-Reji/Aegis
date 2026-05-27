const crypto = require('node:crypto');

class DoctorService {
  constructor({ doctorRepository }) {
    this.doctorRepository = doctorRepository;
  }

  async getAllDoctors() {
    return await this.doctorRepository.findAll();
  }

  async getDoctorById(id) {
    const doctor = await this.doctorRepository.findById(id);
    if (!doctor) {
      throw new Error('Doctor not found');
    }
    return doctor;
  }

  // Admin/Staff logic for adding a doctor
  async addDoctor(payload) {
    // In a real app, generate a user for the doctor as well so they can login.
    // For Phase 1, just adding doctor profiles.
    return await this.doctorRepository.create({
      id: crypto.randomUUID(),
      doctorName: payload.doctorName,
      specialization: payload.specialization,
      availability: payload.availability || null,
    });
  }
}

module.exports = { DoctorService };
