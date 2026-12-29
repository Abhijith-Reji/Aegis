import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-layout">
      <!-- Left Enterprise Brand & Queue Showcase Panel -->
      <aside class="auth-hero">
        <div class="hero-grid" aria-hidden="true"></div>
        <svg class="hero-watermark" viewBox="0 0 200 200" fill="none" aria-hidden="true">
          <path d="M100 10 180 38V95C180 142 148 175 100 192 52 175 20 142 20 95V38Z" stroke="#A7F3D0" stroke-width="1.5" />
          <path d="M100 28 164 50V95C164 132 138 158 100 172 62 158 36 132 36 95V50Z" stroke="#FFFFFF" stroke-width="1" />
        </svg>

        <div class="hero-top">
          <img src="/assets/aegis-logo-dark.svg" alt="Aegis" class="hero-logo" />
          <span class="hero-pill">
            <span class="pill-dot"></span>
            Clinic Operations Platform
          </span>
        </div>

        <div class="hero-center">
          <div class="hero-copy">
            <h2>Protected clinic flow, token by token.</h2>
            <p>
              Centralize doctor schedules, real-time OPD queues, and conflict-free patient
              bookings across reception desks and self-service portals.
            </p>
          </div>

          <div class="preview-card">
            <div class="preview-head">
              <div class="preview-title">
                <span class="pill-dot"></span>
                <span>Morning OPD • Cardiology</span>
              </div>
              <span class="mono preview-tz">Asia/Kolkata</span>
            </div>
            <div class="preview-slots">
              <div class="pslot pslot-done">
                <span class="mono pslot-num">T-012</span>
                <span class="mono pslot-time">09:45 AM</span>
                <span class="pslot-tag tag-done">Completed</span>
              </div>
              <div class="pslot pslot-wait">
                <span class="mono pslot-num">T-013</span>
                <span class="mono pslot-time">10:00 AM</span>
                <span class="pslot-tag tag-wait">Checked-In</span>
              </div>
              <div class="pslot pslot-next">
                <span class="mono pslot-num">T-014</span>
                <span class="mono pslot-time">10:15 AM</span>
                <span class="pslot-tag tag-next">Next Token</span>
              </div>
            </div>
            <div class="preview-foot">
              <span><i class="pi pi-lock" aria-hidden="true"></i> Row-locked booking • Zero duplicates</span>
              <span class="mono">15m interval</span>
            </div>
          </div>
        </div>

        <div class="hero-trust">
          <div class="trust-item">
            <span class="trust-title"><i class="pi pi-verified" aria-hidden="true"></i> Role-Based Access</span>
            <span class="trust-sub">Admin, Staff &amp; Patient</span>
          </div>
          <div class="trust-item">
            <span class="trust-title"><i class="pi pi-clock" aria-hidden="true"></i> Timezone Safe</span>
            <span class="trust-sub">Clinic IANA rules</span>
          </div>
          <div class="trust-item">
            <span class="trust-title"><i class="pi pi-file-check" aria-hidden="true"></i> Audit Ready</span>
            <span class="trust-sub">Sanitized change log</span>
          </div>
        </div>
      </aside>

      <!-- Right Auth Panel -->
      <section class="auth-panel">
        <div class="mobile-banner">
          <div class="mobile-banner-top">
            <img src="/assets/aegis-logo-dark.svg" alt="Aegis" class="mobile-logo" />
            <button
              type="button"
              class="mobile-theme-btn"
              [attr.aria-label]="theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
              (click)="theme.toggle()"
            >
              <i class="pi" [class]="theme.isDark() ? 'pi-sun' : 'pi-moon'" aria-hidden="true"></i>
            </button>
          </div>
          <span class="mobile-eyebrow mono">Clinic Operations &amp; Patient Portal</span>
          <h2 class="mobile-headline">Protected clinic flow, token by token.</h2>
        </div>

        <header class="panel-top">
          <button
            type="button"
            class="aegis-icon-btn"
            [attr.aria-label]="theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode'"
            (click)="theme.toggle()"
          >
            <i class="pi" [class]="theme.isDark() ? 'pi-sun' : 'pi-moon'" aria-hidden="true"></i>
          </button>
        </header>

        <main class="panel-main">
          <article class="auth-card">
            <header class="auth-card-head">
              <h1>Sign in to Aegis</h1>
              <p>Enter your clinic or patient credentials to continue.</p>
            </header>

            @if (error()) {
              <div class="aegis-alert aegis-alert-error" role="alert">
                <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
                <span>{{ error() }}</span>
              </div>
            }

            <form class="auth-form" (ngSubmit)="submit()">
              <label class="aegis-field">
                <span class="aegis-field-label">Email Address</span>
                <div class="input-with-icon">
                  <i class="pi pi-envelope left-icon" aria-hidden="true"></i>
                  <input
                    class="aegis-input pad-left"
                    type="email"
                    name="email"
                    autocomplete="email"
                    placeholder="admin@aegis.local"
                    [(ngModel)]="email"
                    required
                  />
                </div>
              </label>

              <label class="aegis-field">
                <span class="aegis-field-label">Password</span>
                <div class="input-with-icon">
                  <i class="pi pi-lock left-icon" aria-hidden="true"></i>
                  <input
                    class="aegis-input pad-left pad-right"
                    [type]="showPassword() ? 'text' : 'password'"
                    name="password"
                    autocomplete="current-password"
                    placeholder="Enter your password"
                    [(ngModel)]="password"
                    required
                  />
                  <button
                    type="button"
                    class="pw-toggle"
                    [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                    (click)="showPassword.set(!showPassword())"
                  >
                    <i class="pi" [class]="showPassword() ? 'pi-eye-slash' : 'pi-eye'" aria-hidden="true"></i>
                  </button>
                </div>
              </label>

              <div class="auth-row">
                <label class="remember-label">
                  <input type="checkbox" name="remember" [(ngModel)]="remember" />
                  <span>Remember me</span>
                </label>
                <span class="admin-hint">Help? Contact clinic admin</span>
              </div>

              <button type="submit" class="aegis-btn aegis-btn-primary submit-btn" [disabled]="loading()">
                @if (loading()) {
                  <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
                  <span>Signing in...</span>
                } @else {
                  <span>Sign In</span>
                  <i class="pi pi-arrow-right" aria-hidden="true"></i>
                }
              </button>
            </form>

            <footer class="auth-card-foot">
              <span>New patient?</span>
              <a routerLink="/register" class="accent-link">Create a patient account</a>
            </footer>
          </article>

          <p class="security-note">
            Authorized access only • Activity is recorded in the clinic audit trail.
          </p>
        </main>

        <footer class="panel-foot">
          <span>Aegis Healthcare Scheduling Platform</span>
          <span class="mono">IST • UTC+05:30</span>
        </footer>
      </section>
    </div>
  `,
  styles: `
    .auth-layout {
      min-height: 100vh;
      display: grid;
      grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr);
    }

    .auth-hero {
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 3rem;
      background:
        radial-gradient(ellipse 80% 60% at 15% 15%, rgba(16, 185, 129, 0.24), transparent 60%),
        radial-gradient(ellipse 65% 55% at 90% 90%, rgba(5, 150, 105, 0.2), transparent 55%),
        linear-gradient(155deg, #064e3b 0%, #05382b 52%, #0b1915 100%);
      border-right: 1px solid rgba(6, 78, 59, 0.35);
      color: #ffffff;
    }

    :host-context(html[data-theme='dark']) .auth-hero {
      background:
        radial-gradient(ellipse 75% 55% at 15% 15%, rgba(16, 185, 129, 0.14), transparent 60%),
        radial-gradient(ellipse 60% 50% at 88% 92%, rgba(16, 185, 129, 0.08), transparent 55%),
        linear-gradient(160deg, #101319 0%, #0d1014 55%, #090b0e 100%);
      border-right-color: var(--border-subtle);
    }

    .hero-grid {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-image:
        linear-gradient(to right, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
      background-size: 40px 40px;
      mask-image: radial-gradient(ellipse 90% 80% at 35% 35%, #000 45%, transparent 100%);
    }

    .hero-watermark {
      position: absolute;
      right: -96px;
      bottom: -96px;
      width: 420px;
      height: 420px;
      opacity: 0.06;
      pointer-events: none;
    }

    .hero-top,
    .hero-center,
    .hero-trust {
      position: relative;
      z-index: 2;
    }

    .hero-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .hero-logo {
      height: 40px;
      width: auto;
    }

    .hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.3rem 0.75rem;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.09);
      border: 1px solid rgba(255, 255, 255, 0.14);
      font-family: var(--font-mono);
      font-size: 11px;
      color: #d1fae5;
    }

    .pill-dot {
      width: 7px;
      height: 7px;
      border-radius: 9999px;
      background: #a7f3d0;
      display: inline-block;
    }

    .hero-center {
      max-width: 500px;
      display: flex;
      flex-direction: column;
      gap: 2rem;
    }

    .hero-copy h2 {
      font-size: 36px;
      line-height: 1.15;
      color: #ffffff;
      font-weight: 700;
      margin-bottom: 0.85rem;
    }

    .hero-copy p {
      font-size: 15px;
      line-height: 1.6;
      color: rgba(209, 250, 229, 0.8);
    }

    :host-context(html[data-theme='dark']) .hero-copy p {
      color: #9ca3af;
    }

    .preview-card {
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(10px);
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      box-shadow: 0 24px 60px -16px rgba(0, 0, 0, 0.45);
    }

    :host-context(html[data-theme='dark']) .preview-card {
      background: rgba(24, 26, 31, 0.9);
      border-color: var(--border-subtle);
    }

    .preview-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }

    .preview-title {
      display: flex;
      align-items: center;
      gap: 0.55rem;
      font-weight: 600;
      font-size: 13px;
    }

    .preview-tz {
      font-size: 11px;
      color: rgba(167, 243, 208, 0.85);
    }

    .preview-slots {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.6rem;
    }

    .pslot {
      border-radius: 10px;
      padding: 0.65rem 0.7rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }

    .pslot-done {
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.04);
    }

    .pslot-wait {
      border: 1px solid rgba(251, 191, 36, 0.35);
      background: rgba(245, 158, 11, 0.12);
    }

    .pslot-next {
      border: 1px solid rgba(167, 243, 208, 0.5);
      background: rgba(16, 185, 129, 0.2);
    }

    .pslot-num {
      font-size: 12px;
      font-weight: 600;
      color: #ffffff;
    }

    .pslot-done .pslot-num {
      color: rgba(255, 255, 255, 0.65);
    }

    .pslot-wait .pslot-num {
      color: #fde68a;
    }

    .pslot-time {
      font-size: 10.5px;
      color: rgba(255, 255, 255, 0.55);
    }

    .pslot-next .pslot-time {
      color: #a7f3d0;
    }

    .pslot-tag {
      margin-top: 0.25rem;
      display: inline-flex;
      width: fit-content;
      padding: 0.1rem 0.4rem;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
    }

    .tag-done {
      background: rgba(148, 163, 184, 0.2);
      color: #cbd5e1;
    }

    .tag-wait {
      background: rgba(251, 191, 36, 0.2);
      color: #fde68a;
    }

    .tag-next {
      background: #a7f3d0;
      color: #064e3b;
    }

    .preview-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      color: rgba(209, 250, 229, 0.72);
    }

    .preview-foot i {
      font-size: 11px;
      color: #a7f3d0;
      margin-right: 0.25rem;
    }

    .hero-trust {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1.25rem;
      padding-top: 1.25rem;
      border-top: 1px solid rgba(255, 255, 255, 0.12);
    }

    .trust-item {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
    }

    .trust-title {
      font-size: 12.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
    }

    .trust-title i {
      color: #6ee7b7;
      font-size: 13px;
    }

    .trust-sub {
      font-size: 11.5px;
      color: rgba(209, 250, 229, 0.65);
    }

    /* Right Auth Panel */
    .auth-panel {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background-color: var(--bg-canvas);
      background-image: radial-gradient(rgba(15, 23, 42, 0.055) 1px, transparent 1px);
      background-size: 24px 24px;
      padding: 2rem 2.5rem;
    }

    :host-context(html[data-theme='dark']) .auth-panel {
      background-image: radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px);
    }

    .mobile-banner {
      display: none;
    }

    .panel-top {
      display: flex;
      justify-content: flex-end;
    }

    .panel-main {
      width: 100%;
      max-width: 432px;
      margin: auto;
      padding: 1.5rem 0;
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }

    .auth-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: 16px;
      padding: 2rem;
      box-shadow: var(--shadow-elevated);
      display: flex;
      flex-direction: column;
      gap: 1.35rem;
    }

    .auth-card-head h1 {
      font-size: 26px;
      font-weight: 700;
      margin-bottom: 0.25rem;
    }

    .auth-card-head p {
      font-size: 13.5px;
      color: var(--text-secondary);
    }

    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .input-with-icon {
      position: relative;
      display: flex;
      align-items: center;
    }

    .left-icon {
      position: absolute;
      left: 0.85rem;
      color: var(--text-muted);
      font-size: 14px;
      pointer-events: none;
    }

    .pad-left {
      padding-left: 2.35rem;
    }

    .pad-right {
      padding-right: 2.5rem;
    }

    .pw-toggle {
      position: absolute;
      right: 0.35rem;
      width: 32px;
      height: 32px;
      border-radius: 6px;
      border: 0;
      background: transparent;
      color: var(--text-secondary);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .pw-toggle:hover {
      color: var(--text-primary);
    }

    .auth-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }

    .remember-label {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      font-size: 13px;
      color: var(--text-secondary);
      cursor: pointer;
      user-select: none;
    }

    .remember-label input {
      accent-color: var(--primary);
      width: 15px;
      height: 15px;
    }

    .admin-hint {
      font-size: 12px;
      color: var(--text-muted);
    }

    .submit-btn {
      width: 100%;
      min-height: 44px;
      margin-top: 0.2rem;
    }

    .auth-card-foot {
      padding-top: 1.15rem;
      border-top: 1px solid var(--border-subtle);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.35rem;
      font-size: 13px;
      color: var(--text-secondary);
    }

    .accent-link {
      color: var(--primary-soft-text);
      font-weight: 600;
    }

    .accent-link:hover {
      text-decoration: underline;
    }

    .security-note {
      font-size: 12px;
      color: var(--text-muted);
      text-align: center;
    }

    .panel-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11.5px;
      color: var(--text-muted);
    }

    @media (max-width: 1023px) {
      .auth-layout {
        grid-template-columns: 1fr;
      }

      .auth-hero,
      .panel-top {
        display: none;
      }

      .auth-panel {
        padding: 0;
        background-image: none;
      }

      .mobile-banner {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding: 1.5rem 1.25rem 4rem;
        color: #ffffff;
        background:
          linear-gradient(to right, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
          radial-gradient(ellipse 90% 80% at 20% 20%, rgba(16, 185, 129, 0.25), transparent 65%),
          linear-gradient(160deg, #064e3b 0%, #053327 100%);
        background-size: 32px 32px, 32px 32px, auto, auto;
      }

      .mobile-banner-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .mobile-logo {
        height: 34px;
      }

      .mobile-theme-btn {
        width: 36px;
        height: 36px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(255, 255, 255, 0.1);
        color: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }

      .mobile-eyebrow {
        font-size: 10.5px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #a7f3d0;
      }

      .mobile-headline {
        font-size: 22px;
        color: #ffffff;
        line-height: 1.2;
      }

      .panel-main {
        padding: 0 1rem 1.5rem;
        margin-top: -2.5rem;
      }

      .panel-foot {
        padding: 0 1.25rem 1.25rem;
        flex-direction: column;
        gap: 0.2rem;
      }
    }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly theme = inject(ThemeService);

  email = '';
  password = '';
  remember = true;

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);

  async submit(): Promise<void> {
    this.error.set('');
    if (!this.email.trim() || !this.password) {
      this.error.set('Please enter both your email address and password.');
      return;
    }
    this.loading.set(true);
    try {
      await this.auth.login(this.email.trim(), this.password, this.remember);
      await this.router.navigate(['/dashboard']);
    } catch (err) {
      this.error.set(extractApiError(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      this.loading.set(false);
    }
  }
}
