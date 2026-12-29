import { Injectable, signal, computed } from '@angular/core';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TableDensity = 'comfortable' | 'compact';

const THEME_KEY = 'aegis-theme-mode';
const DENSITY_KEY = 'aegis-table-density';
const MOTION_KEY = 'aegis-reduced-motion';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly mode = signal<ThemeMode>('light');
  readonly density = signal<TableDensity>('comfortable');
  readonly reducedMotion = signal(false);
  readonly resolvedTheme = signal<'light' | 'dark'>('light');
  readonly isDark = computed(() => this.resolvedTheme() === 'dark');

  private mediaQuery?: MediaQueryList;

  initialize(): void {
    try {
      const savedMode = localStorage.getItem(THEME_KEY) as ThemeMode | null;
      const savedDensity = localStorage.getItem(DENSITY_KEY) as TableDensity | null;
      const savedMotion = localStorage.getItem(MOTION_KEY);

      if (savedMode === 'light' || savedMode === 'dark' || savedMode === 'system') {
        this.mode.set(savedMode);
      }
      if (savedDensity === 'comfortable' || savedDensity === 'compact') {
        this.density.set(savedDensity);
      }
      if (savedMotion === 'true') {
        this.reducedMotion.set(true);
      }
    } catch {
      // Ignore storage access errors
    }

    if (typeof window !== 'undefined' && window.matchMedia) {
      this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      this.mediaQuery.addEventListener('change', () => {
        if (this.mode() === 'system') this.apply();
      });
    }
    this.apply();
  }

  setMode(mode: ThemeMode): void {
    this.mode.set(mode);
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {}
    this.apply();
  }

  toggle(): void {
    this.setMode(this.isDark() ? 'light' : 'dark');
  }

  setDensity(density: TableDensity): void {
    this.density.set(density);
    try {
      localStorage.setItem(DENSITY_KEY, density);
    } catch {}
    this.apply();
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion.set(enabled);
    try {
      localStorage.setItem(MOTION_KEY, String(enabled));
    } catch {}
    this.apply();
  }

  private apply(): void {
    const mode = this.mode();
    const resolved: 'light' | 'dark' =
      mode === 'system'
        ? this.mediaQuery?.matches
          ? 'dark'
          : 'light'
        : mode;

    this.resolvedTheme.set(resolved);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', resolved);
      document.documentElement.setAttribute('data-density', this.density());
      document.documentElement.setAttribute(
        'data-reduced-motion',
        String(this.reducedMotion()),
      );
    }
  }
}
