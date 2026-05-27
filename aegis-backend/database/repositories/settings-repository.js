class SettingsRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async getAll() {
    const query = `
      SELECT setting_key AS "key", setting_value AS "value"
      FROM system_settings
    `;
    const result = await this.pool.query(query);
    return result.rows.reduce((acc, row) => {
      acc[row.key] = row.value;
      return acc;
    }, {});
  }

  async getByKey(key) {
    const query = `
      SELECT setting_value AS "value"
      FROM system_settings
      WHERE setting_key = $1
    `;
    const result = await this.pool.query(query, [key]);
    return result.rows[0]?.value || null;
  }

  async set(key, value) {
    const query = `
      INSERT INTO system_settings (setting_key, setting_value, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (setting_key) DO UPDATE
      SET setting_value = EXCLUDED.setting_value, updated_at = NOW()
      RETURNING setting_key AS "key", setting_value AS "value"
    `;
    const result = await this.pool.query(query, [key, value]);
    return result.rows[0];
  }
}

module.exports = {
  SettingsRepository,
};
