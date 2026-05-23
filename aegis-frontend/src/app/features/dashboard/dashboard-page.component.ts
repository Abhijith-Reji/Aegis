import { CommonModule } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';

@Component({
  selector: 'app-dashboard-page',
  imports: [CommonModule],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.scss',
})
export class DashboardPageComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly themeService = inject(ThemeService);

  protected readonly currentUser = this.authService.currentUser;
  protected readonly isDarkTheme = this.themeService.isDark;
  protected readonly themeToggleLabel = computed(() =>
    this.isDarkTheme() ? 'Switch to light theme' : 'Switch to dark theme',
  );
  protected readonly firstName = computed(() => {
    const name = this.currentUser()?.name ?? 'Team';
    return name.split(' ')[0];
  });
  protected readonly roleLabel = computed(() => {
    const role = this.currentUser()?.role ?? 'staff';
    return `${role.charAt(0).toUpperCase()}${role.slice(1)}`;
  });

  protected readonly summaryCards = [
    {
      label: 'Confirmed appointments',
      note: '+9% vs yesterday',
      value: '84',
    },
    {
      label: 'Average wait time',
      note: 'Held under target',
      value: '18 min',
    },
    {
      label: 'Token overflow alerts',
      note: 'No collisions detected',
      value: '0',
    },
  ];

  protected readonly queueLanes = [
    { lane: 'General OPD', load: 'Moderate', tokens: '24 / 30 tokens' },
    { lane: 'Cardiology', load: 'High', tokens: '18 / 18 tokens' },
    { lane: 'Pediatrics', load: 'Steady', tokens: '12 / 20 tokens' },
  ];

  protected readonly teamPulse = [
    { member: 'Front desk', status: 'Patients flowing on schedule' },
    { member: 'Doctor roster', status: 'All assigned sessions active' },
    { member: 'Queue monitor', status: 'No duplicate token activity' },
  ];

  protected toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }
}
