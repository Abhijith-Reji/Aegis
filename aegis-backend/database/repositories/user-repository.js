class UserRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findByEmail(email) {
    const query = `
      SELECT
        user_id AS id,
        name,
        email,
        password_hash AS "passwordHash",
        role,
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM users
      WHERE email = $1
      LIMIT 1
    `;

    const result = await this.pool.query(query, [email.trim().toLowerCase()]);
    return result.rows[0] ?? null;
  }

  async findById(id) {
    const query = `
      SELECT
        user_id AS id,
        name,
        email,
        password_hash AS "passwordHash",
        role,
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM users
      WHERE user_id = $1
      LIMIT 1
    `;

    const result = await this.pool.query(query, [id]);
    return result.rows[0] ?? null;
  }
}

module.exports = {
  UserRepository,
};
