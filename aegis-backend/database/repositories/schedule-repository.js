class ScheduleRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findByDoctorId(doctorId) {
    const query = `
      SELECT
        schedule_id AS id,
        doctor_id AS "doctorId",
        start_time AS "startTime",
        end_time AS "endTime",
        interval_minutes AS "intervalMinutes",
        token_limit AS "tokenLimit",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM schedules
      WHERE doctor_id = $1
    `;
    const result = await this.pool.query(query, [doctorId]);
    return result.rows;
  }

  async create(schedule) {
    const query = `
      INSERT INTO schedules (schedule_id, doctor_id, start_time, end_time, interval_minutes, token_limit)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        schedule_id AS id,
        doctor_id AS "doctorId",
        start_time AS "startTime",
        end_time AS "endTime",
        interval_minutes AS "intervalMinutes",
        token_limit AS "tokenLimit",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;
    const result = await this.pool.query(query, [
      schedule.id,
      schedule.doctorId,
      schedule.startTime,
      schedule.endTime,
      schedule.intervalMinutes,
      schedule.tokenLimit
    ]);
    return result.rows[0];
  }
}

module.exports = {
  ScheduleRepository,
};
