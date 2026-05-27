class SettingsService {
  constructor(settingsRepository) {
    this.settingsRepository = settingsRepository;
  }

  async getAllSettings() {
    return this.settingsRepository.getAll();
  }

  async getSetting(key) {
    return this.settingsRepository.getByKey(key);
  }

  async updateSettings(settingsData) {
    const updated = {};
    for (const [key, value] of Object.entries(settingsData)) {
      if (typeof value === 'string' || typeof value === 'number') {
        const result = await this.settingsRepository.set(key, value.toString());
        updated[result.key] = result.value;
      }
    }
    return updated;
  }
}

module.exports = {
  SettingsService,
};
