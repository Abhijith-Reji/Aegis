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

  async create(user) {
    const query = `
      INSERT INTO users (user_id, name, email, password_hash, role, status)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        user_id AS id,
        name,
        email,
        role,
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;
    
    const result = await this.pool.query(query, [
      user.id,
      user.name,
      user.email.trim().toLowerCase(),
      user.passwordHash,
      user.role,
      user.status || 'active'
    ]);
    
    return result.rows[0];
  }
}

module.exports = {
  UserRepository,
};
