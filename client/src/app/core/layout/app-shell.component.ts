import {
  Component,
  ChangeDetectionStrategy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  type ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import type { UserRole } from '../models/api.models';
import { ThemeService } from '../theme/theme.service';
import { userInitials } from '../utils/format';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', route: '/dashboard', icon: 'pi-th-large', roles: ['admin', 'staff', 'patient'] },
  { label: 'Book Appointments', route: '/book', icon: 'pi-calendar-plus', roles: ['admin', 'staff', 'patient'] },
  { label: 'Appointments', route: '/appointments', icon: 'pi-list-check', roles: ['admin', 'staff'] },
  { label: 'My Appointments', route: '/my-appointments', icon: 'pi-calendar', roles: ['patient'] },
  { label: 'Doctors', route: '/doctors', icon: 'pi-user-plus', roles: ['admin', 'staff'] },
  { label: 'Schedules', route: '/schedules', icon: 'pi-clock', roles: ['admin', 'staff'] },
  { label: 'Patient List', route: '/patients', icon: 'pi-users', roles: ['admin', 'staff'] },
  { label: 'Profile', route: '/profile', icon: 'pi-id-card', roles: ['patient'] },
  { label: 'Users', route: '/users', icon: 'pi-shield', roles: ['admin'] },
  { label: 'Audit Log', route: '/audit', icon: 'pi-history', roles: ['admin'] },
  { label: 'Settings', route: '/settings', icon: 'pi-cog', roles: ['admin', 'staff', 'patient'] },
];

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="shell" [class.sidebar-collapsed]="collapsed()" [class.mobile-open]="mobileOpen()">
      <!-- Mobile backdrop -->
      @if (mobileOpen()) {
        <div class="shell-backdrop" (click)="mobileOpen.set(false)" aria-hidden="true"></div>
      }

      <!-- Unified Role-Based Sidebar -->
      <aside class="shell-sidebar" aria-label="Primary navigation">
        <div class="sidebar-top">
          <a routerLink="/dashboard" class="brand" (click)="mobileOpen.set(false)">
            <span class="brand-icon" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="34" height="34" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M32 5 55 13.5V30C55 44 46 53.5 32 59 18 53.5 9 44 9 30V13.5Z"
                  [attr.fill]="'var(--brand-shield)'"
                  [attr.stroke]="'var(--brand-shield)'"
                  stroke-width="4"
                  stroke-linejoin="round"
                />
                <path fill="#FFFFFF" d="M27 13h10v10H27zM15 25h10v10H15zM27 25h10v10H27zM27 37h10v10H27z" />
                <path fill="#A7F3D0" d="M39 25h10v10H39z" />
              </svg>
            </span>
            @if (!collapsed() || mobileOpen()) {
              <span class="brand-text">
                <span class="brand-title">Aegis</span>
                <span class="brand-sub">
                  {{ auth.userRole() === 'patient' ? 'Patient Portal' : 'Clinic Operations' }}
                </span>
              </span>
            }
          </a>

          <nav class="sidebar-nav">
            @for (item of visibleNavItems(); track item.route) {
              <a
                [routerLink]="item.route"
                routerLinkActive="active"
                class="nav-item"
                [attr.title]="collapsed() ? item.label : null"
                (click)="mobileOpen.set(false)"
              >
                <i class="pi" [class]="item.icon" aria-hidden="true"></i>
                @if (!collapsed() || mobileOpen()) {
                  <span class="nav-label">{{ item.label }}</span>
                }
              </a>
            }
          </nav>
        </div>

        @if (!collapsed() || mobileOpen()) {
          <div class="sidebar-footer">
            <div class="clinic-name">{{ auth.clinicSettings().clinicName }}</div>
            <div class="clinic-tz mono">TZ: {{ auth.clinicSettings().clinicTimezone }}</div>
          </div>
        }
      </aside>

      <!-- Main Column -->
      <div class="shell-main">
        <header class="shell-topbar">
          <div class="topbar-left">
            <button
              type="button"
              class="aegis-icon-btn"
              aria-label="Toggle navigation sidebar"
              (click)="toggleSidebar()"
            >
              <i class="pi pi-bars" aria-hidden="true"></i>
            </button>
            <div class="page-heading">
              <h1 class="page-title">{{ pageTitle() }}</h1>
              <span class="page-meta mono">{{ currentDateLabel() }} • {{ auth.clinicSettings().clinicTimezone }}</span>
            </div>
          </div>

          <div class="topbar-right">
            <div class="user-pill">
              <span class="avatar" aria-hidden="true">{{ initials() }}</span>
              <div class="user-meta">
                <span class="user-name">{{ auth.user()?.name }}</span>
                <span class="user-role">{{ auth.user()?.role?.toUpperCase() }}</span>
              </div>
            </div>

            <button
              type="button"
              class="aegis-icon-btn"
              [attr.aria-label]="theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
              (click)="theme.toggle()"
            >
              <i class="pi" [class]="theme.isDark() ? 'pi-sun' : 'pi-moon'" aria-hidden="true"></i>
            </button>

            <button type="button" class="aegis-btn aegis-btn-secondary logout-btn" (click)="auth.logout()">
              <i class="pi pi-sign-out" aria-hidden="true"></i>
              <span class="logout-text">Logout</span>
            </button>
          </div>
        </header>

        <main class="shell-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: `
    .shell {
      display: flex;
      min-height: 100vh;
      background: var(--bg-canvas);
    }

    .shell-backdrop {
      display: none;
    }

    .shell-sidebar {
      width: 256px;
      flex-shrink: 0;
      background: var(--bg-sidebar);
      border-right: 1px solid var(--border-subtle);
      padding: 1rem;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      transition: width 160ms ease, transform 180ms ease;
      z-index: 40;
    }

    .sidebar-collapsed .shell-sidebar {
      width: 76px;
    }

    .sidebar-top {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.65rem;
      padding: 0.25rem 0.35rem;
      border-radius: 8px;
    }

    .brand-icon {
      width: 34px;
      height: 34px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .brand-title {
      font-family: var(--font-display);
      font-size: 17px;
      font-weight: 700;
      line-height: 1.1;
      color: var(--text-primary);
    }

    .brand-sub {
      font-size: 11.5px;
      color: var(--text-secondary);
      white-space: nowrap;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 0.7rem;
      padding: 0.6rem 0.8rem;
      border-radius: 8px;
      color: var(--text-secondary);
      font-weight: 500;
      font-size: 13.5px;
      border: 1px solid transparent;
      transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
    }

    .nav-item i {
      font-size: 15px;
      width: 18px;
      text-align: center;
      flex-shrink: 0;
    }

    .nav-item:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    .nav-item.active {
      background: var(--primary);
      color: #ffffff;
      font-weight: 600;
    }

    :host-context(html[data-theme='dark']) .nav-item.active {
      background: var(--primary-soft);
      border-color: var(--primary-soft-border);
      color: var(--primary-soft-text);
    }

    .sidebar-collapsed .nav-item {
      justify-content: center;
      padding: 0.65rem;
    }

    .sidebar-footer {
      border: 1px solid var(--border-subtle);
      background: var(--bg-canvas);
      border-radius: 10px;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .clinic-name {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .clinic-tz {
      font-size: 11px;
      color: var(--text-secondary);
    }

    .shell-main {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .shell-topbar {
      height: 68px;
      background: var(--bg-topbar);
      border-bottom: 1px solid var(--border-subtle);
      padding: 0 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      position: sticky;
      top: 0;
      z-index: 30;
    }

    .topbar-left {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      min-width: 0;
    }

    .page-heading {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .page-title {
      font-size: 18px;
      font-weight: 700;
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .page-meta {
      font-size: 11.5px;
      color: var(--text-secondary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      flex-shrink: 0;
    }

    .user-pill {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      padding: 0.25rem 0.65rem 0.25rem 0.3rem;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-canvas);
    }

    .avatar {
      width: 30px;
      height: 30px;
      border-radius: 9999px;
      background: var(--primary);
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .user-meta {
      display: flex;
      flex-direction: column;
      line-height: 1.15;
    }

    .user-name {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-primary);
    }

    .user-role {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 600;
      color: var(--primary-soft-text);
      letter-spacing: 0.04em;
    }

    .shell-content {
      flex: 1;
      padding: 1.5rem;
    }

    @media (max-width: 1023px) {
      .shell-sidebar {
        position: fixed;
        left: 0;
        top: 0;
        bottom: 0;
        width: 264px !important;
        transform: translateX(-100%);
      }

      .mobile-open .shell-sidebar {
        transform: translateX(0);
      }

      .shell-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
        z-index: 35;
      }

      .user-meta,
      .logout-text,
      .page-meta {
        display: none;
      }

      .user-pill {
        padding: 0.2rem;
        border: 0;
        background: transparent;
      }

      .shell-topbar {
        padding: 0 1rem;
      }

      .shell-content {
        padding: 1rem;
      }
    }
  `,
})
export class AppShellComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly collapsed = signal(false);
  readonly mobileOpen = signal(false);
  readonly pageTitle = signal('Dashboard');

  readonly visibleNavItems = computed(() => {
    const role = this.auth.userRole();
    if (!role) return [];
    return NAV_ITEMS.filter((item) => item.roles.includes(role));
  });

  readonly initials = computed(() => userInitials(this.auth.user()?.name));

  readonly currentDateLabel = computed(() => {
    const tz = this.auth.clinicSettings().clinicTimezone || 'Asia/Kolkata';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: tz,
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date());
    } catch {
      return new Date().toLocaleDateString();
    }
  });

  constructor() {
    this.syncTitle();
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.syncTitle());
  }

  private syncTitle(): void {
    let active: ActivatedRoute | null = this.route;
    while (active?.firstChild) active = active.firstChild;
    const activeTitle = active?.snapshot?.data?.['title'] as string | undefined;
    if (activeTitle) {
      this.pageTitle.set(activeTitle);
      return;
    }

    let snap: ActivatedRouteSnapshot | null = this.router.routerState?.snapshot?.root ?? null;
    while (snap?.firstChild) snap = snap.firstChild;
    this.pageTitle.set((snap?.data?.['title'] as string | undefined) ?? 'Aegis');
  }

  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      this.mobileOpen.update((v) => !v);
    } else {
      this.collapsed.update((v) => !v);
    }
  }
}
