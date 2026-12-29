import { Injectable, signal } from '@angular/core';

export interface RuntimeConfig {
  apiBaseUrl: string;
}

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  readonly apiBaseUrl = signal('/api');

  async load(): Promise<void> {
    try {
      const response = await fetch('/assets/config.json', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json()) as Partial<RuntimeConfig>;
      if (data.apiBaseUrl && typeof data.apiBaseUrl === 'string') {
        const trimmed = data.apiBaseUrl.replace(/\/+$/, '');
        this.apiBaseUrl.set(trimmed || '/api');
      }
    } catch {
      // Fallback to relative /api (Nginx reverse proxy / dev proxy)
    }
  }

  url(path: string): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${this.apiBaseUrl()}${cleanPath}`;
  }
}
