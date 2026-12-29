import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { MessageService } from 'primeng/api';
import { routes } from './app.routes';
import { AppConfigService } from './core/config/app-config.service';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { AegisPreset } from './core/theme/aegis-preset';
import { ThemeService } from './core/theme/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideRouter(routes, withComponentInputBinding()),
    provideAnimationsAsync(),
    MessageService,
    providePrimeNG({
      theme: {
        preset: AegisPreset,
        options: {
          darkModeSelector: '[data-theme="dark"]',
        },
      },
    }),
    provideAppInitializer(async () => {
      const theme = inject(ThemeService);
      const config = inject(AppConfigService);
      const auth = inject(AuthService);
      theme.initialize();
      await config.load();
      await auth.initialize();
    }),
  ],
};
