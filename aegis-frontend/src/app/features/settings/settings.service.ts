import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface SystemSettings {
  MAX_ADVANCE_BOOKING_DAYS?: string;
  [key: string]: any;
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);

  getSettings() {
    return this.http.get<SystemSettings>('/api/settings');
  }

  updateSettings(settings: SystemSettings) {
    return this.http.put<SystemSettings>('/api/settings', settings);
  }
}
