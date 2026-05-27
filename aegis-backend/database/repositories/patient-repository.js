class PatientRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findAll() {
    const query = `
      SELECT
        patient_id AS id,
        patient_name AS "patientName",
        mobile_number AS "mobileNumber",
        gender,
        age,
        dob,
        blood_group AS "bloodGroup",
        address,
        email,
        emergency_contact AS "emergencyContact",
        marital_status AS "maritalStatus",
        occupation,
        nationality,
        user_id AS "userId",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM patients
    `;
    const result = await this.pool.query(query);
    return result.rows;
  }

  async findById(id) {
    const query = `
      SELECT
        patient_id AS id,
        patient_name AS "patientName",
        mobile_number AS "mobileNumber",
        gender,
        age,
        dob,
        blood_group AS "bloodGroup",
        address,
        email,
        emergency_contact AS "emergencyContact",
        marital_status AS "maritalStatus",
        occupation,
        nationality,
        user_id AS "userId",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM patients
      WHERE patient_id = $1
      LIMIT 1
    `;
    const result = await this.pool.query(query, [id]);
    return result.rows[0] ?? null;
  }

  async findByUserId(userId) {
    const query = `
      SELECT
        patient_id AS id,
        patient_name AS "patientName",
        mobile_number AS "mobileNumber",
        gender,
        age,
        dob,
        blood_group AS "bloodGroup",
        address,
        email,
        emergency_contact AS "emergencyContact",
        marital_status AS "maritalStatus",
        occupation,
        nationality,
        user_id AS "userId",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM patients
      WHERE user_id = $1
      LIMIT 1
    `;
    const result = await this.pool.query(query, [userId]);
    return result.rows[0] ?? null;
  }

  async create(patient) {
    const query = `
      INSERT INTO patients (
        patient_id, patient_name, mobile_number, gender, age, 
        dob, blood_group, address, email, emergency_contact, 
        marital_status, occupation, nationality, user_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      RETURNING
        patient_id AS id,
        patient_name AS "patientName",
        mobile_number AS "mobileNumber",
        gender,
        age,
        dob,
        blood_group AS "bloodGroup",
        address,
        email,
        emergency_contact AS "emergencyContact",
        marital_status AS "maritalStatus",
        occupation,
        nationality,
        user_id AS "userId",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;
    const result = await this.pool.query(query, [
      patient.id,
      patient.patientName,
      patient.mobileNumber,
      patient.gender,
      patient.age,
      patient.dob,
      patient.bloodGroup,
      patient.address,
      patient.email,
      patient.emergencyContact,
      patient.maritalStatus,
      patient.occupation,
      patient.nationality,
      patient.userId
    ]);
    return result.rows[0];
  }
}

module.exports = {
  PatientRepository,
};
