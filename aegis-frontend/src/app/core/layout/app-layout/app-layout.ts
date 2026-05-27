import { Component, inject, computed } from '@angular/core';
import { RouterOutlet, RouterModule, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../auth/auth.service';
import { ThemeService } from '../../theme/theme.service';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterModule, CommonModule, ButtonModule],
  templateUrl: './app-layout.html',
  styleUrl: './app-layout.scss',
})
export class AppLayout {
  private authService = inject(AuthService);
  private themeService = inject(ThemeService);
  private router = inject(Router);

  currentUser = this.authService.currentUser; // Signal containing the logged in user
  isDarkTheme = this.themeService.isDark;

  themeToggleIcon = computed(() =>
    this.isDarkTheme() ? 'pi pi-sun' : 'pi pi-moon'
  );

  themeToggleLabel = computed(() =>
    this.isDarkTheme() ? 'Switch to light theme' : 'Switch to dark theme',
  );

  toggleTheme() {
    this.themeService.toggleTheme();
  }

  logout() {
    this.authService.logout(true); // pass true to redirect to login
  }
}
