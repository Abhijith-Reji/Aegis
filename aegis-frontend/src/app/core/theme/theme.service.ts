import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

type AppTheme = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private static readonly storageKey = 'aegis.theme';

  private readonly document = inject(DOCUMENT);
  private readonly themeState = signal<AppTheme>('light');

  readonly isDark = computed(() => this.themeState() === 'dark');
  readonly theme = this.themeState.asReadonly();

  initialize(): void {
    this.applyTheme(this.readStoredTheme() ?? this.getPreferredTheme(), false);
  }

  toggleTheme(): void {
    this.applyTheme(this.isDark() ? 'light' : 'dark', true);
  }

  private applyTheme(theme: AppTheme, persistTheme: boolean): void {
    this.themeState.set(theme);

    const rootElement = this.document.documentElement;
    rootElement.dataset['theme'] = theme;
    rootElement.style.colorScheme = theme;

    this.updateThemeColor(theme);

    if (persistTheme && typeof window !== 'undefined') {
      window.localStorage.setItem(ThemeService.storageKey, theme);
    }
  }

  private readStoredTheme(): AppTheme | null {
    if (typeof window === 'undefined') {
      return null;
    }

    const storedTheme = window.localStorage.getItem(ThemeService.storageKey);

    if (storedTheme === 'dark' || storedTheme === 'light') {
      return storedTheme;
    }

    return null;
  }

  private getPreferredTheme(): AppTheme {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }

    return 'light';
  }

  private updateThemeColor(theme: AppTheme): void {
    const themeColor = theme === 'dark' ? '#07110f' : '#edf6fd';
    const metaThemeColor = this.document.querySelector(
      'meta[name="theme-color"]',
    );

    metaThemeColor?.setAttribute('content', themeColor);
  }
}
