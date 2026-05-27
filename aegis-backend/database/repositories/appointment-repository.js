class AppointmentRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findByPatientId(patientId) {
    if (!patientId) {
      const query = `
        SELECT
          a.appointment_id AS id,
          a.patient_id AS "patientId",
          p.patient_name AS "patientName",
          a.doctor_id AS "doctorId",
          d.doctor_name AS "doctorName",
          a.appointment_date AS "appointmentDate",
          a.token_number AS "tokenNumber",
          a.status,
          a.created_at AS "createdAt",
          a.updated_at AS "updatedAt"
        FROM appointments a
        LEFT JOIN patients p ON a.patient_id = p.patient_id
        LEFT JOIN doctors d ON a.doctor_id = d.doctor_id
        ORDER BY a.appointment_date DESC, a.token_number ASC
      `;
      const result = await this.pool.query(query);
      return result.rows;
    }

    const query = `
      SELECT
        a.appointment_id AS id,
        a.patient_id AS "patientId",
        p.patient_name AS "patientName",
        a.doctor_id AS "doctorId",
        d.doctor_name AS "doctorName",
        a.appointment_date AS "appointmentDate",
        a.token_number AS "tokenNumber",
        a.status,
        a.created_at AS "createdAt",
        a.updated_at AS "updatedAt"
      FROM appointments a
      LEFT JOIN patients p ON a.patient_id = p.patient_id
      LEFT JOIN doctors d ON a.doctor_id = d.doctor_id
      WHERE a.patient_id = $1
      ORDER BY a.appointment_date DESC, a.token_number ASC
    `;
    const result = await this.pool.query(query, [patientId]);
    return result.rows;
  }

  async findByDoctorAndDate(doctorId, date) {
    const query = `
      SELECT
        a.appointment_id AS id,
        a.patient_id AS "patientId",
        p.patient_name AS "patientName",
        a.doctor_id AS "doctorId",
        d.doctor_name AS "doctorName",
        a.appointment_date AS "appointmentDate",
        a.token_number AS "tokenNumber",
        a.status,
        a.created_at AS "createdAt",
        a.updated_at AS "updatedAt"
      FROM appointments a
      LEFT JOIN patients p ON a.patient_id = p.patient_id
      LEFT JOIN doctors d ON a.doctor_id = d.doctor_id
      WHERE a.doctor_id = $1 AND a.appointment_date = $2
      ORDER BY a.token_number ASC
    `;
    const result = await this.pool.query(query, [doctorId, date]);
    return result.rows;
  }

  async create(appointment) {
    const query = `
      INSERT INTO appointments (appointment_id, patient_id, doctor_id, appointment_date, token_number, status)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        appointment_id AS id,
        patient_id AS "patientId",
        doctor_id AS "doctorId",
        appointment_date AS "appointmentDate",
        token_number AS "tokenNumber",
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;
    const result = await this.pool.query(query, [
      appointment.id,
      appointment.patientId,
      appointment.doctorId,
      appointment.appointmentDate,
      appointment.tokenNumber,
      appointment.status || 'booked'
    ]);
    return result.rows[0];
  }
}

module.exports = {
  AppointmentRepository,
};
