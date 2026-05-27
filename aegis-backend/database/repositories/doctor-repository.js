class DoctorRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findAll() {
    const query = `
      SELECT
        doctor_id AS id,
        doctor_name AS "doctorName",
        specialization,
        availability,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM doctors
    `;
    const result = await this.pool.query(query);
    return result.rows;
  }

  async findById(id) {
    const query = `
      SELECT
        doctor_id AS id,
        doctor_name AS "doctorName",
        specialization,
        availability,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM doctors
      WHERE doctor_id = $1
      LIMIT 1
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows[0] ?? null;
  }

  async create(doctor) {
    const query = `
      INSERT INTO doctors (doctor_id, doctor_name, specialization, availability)
      VALUES ($1, $2, $3, $4)
      RETURNING
        doctor_id AS id,
        doctor_name AS "doctorName",
        specialization,
        availability,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;
    const result = await this.pool.query(query, [
      doctor.id,
      doctor.doctorName,
      doctor.specialization,
      doctor.availability
    ]);
    return result.rows[0];
  }
}

module.exports = {
  DoctorRepository,
};
