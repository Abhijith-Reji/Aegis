import { Component, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type { PatientGender } from '../../core/models/api.models';
import { ThemeService } from '../../core/theme/theme.service';
import { toIsoDate } from '../../core/utils/format';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, Select, DatePicker],
  template: `
    <div class="auth-layout">
      <!-- Left Patient Portal Panel -->
      <aside class="auth-hero">
        <div class="hero-grid" aria-hidden="true"></div>
        <div class="hero-top">
          <img src="/assets/aegis-logo-dark.svg" alt="Aegis" class="hero-logo" />
          <span class="hero-pill"><span class="pill-dot"></span> Patient Portal</span>
        </div>

        <div class="hero-center">
          <div class="hero-copy">
            <h2>Reserve your clinic token before you leave home.</h2>
            <p>
              Create one verified patient profile to pick available specialists, skip front-desk
              waiting queues, and track your visit history.
            </p>
          </div>

          <div class="steps-card">
            <div class="step-row">
              <span class="step-num step-active mono">01</span>
              <div>
                <div class="step-title">Create your patient profile</div>
                <div class="step-sub">Your account and medical record link securely in one step.</div>
              </div>
            </div>
            <div class="step-row">
              <span class="step-num mono">02</span>
              <div>
                <div class="step-title">Pick a doctor &amp; exact token</div>
                <div class="step-sub">See live slots, break windows, and next-best date suggestions.</div>
              </div>
            </div>
            <div class="step-row">
              <span class="step-num mono">03</span>
              <div>
                <div class="step-title">Arrive on time &amp; check in</div>
                <div class="step-sub">Manage upcoming visits or cancel anytime from any device.</div>
              </div>
            </div>
          </div>
        </div>

        <div class="hero-trust-line">
          <i class="pi pi-shield" aria-hidden="true"></i>
          <span>Your contact details are encrypted and used only for clinic scheduling.</span>
        </div>
      </aside>

      <!-- Right Form Panel -->
      <section class="auth-panel">
        <header class="panel-top">
          <a routerLink="/login" class="mobile-only-logo">
            <img [src]="theme.isDark() ? '/assets/aegis-logo-dark.svg' : '/assets/aegis-logo-light.svg'" alt="Aegis" height="32" />
          </a>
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
              <h1>Create a Patient Account</h1>
              <p>Register once to book doctor tokens and track clinic appointments.</p>
            </header>

            @if (error()) {
              <div class="aegis-alert aegis-alert-error" role="alert">
                <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
                <span>{{ error() }}</span>
              </div>
            }

            <form class="reg-grid" (ngSubmit)="submit()">
              <label class="aegis-field span-2">
                <span class="aegis-field-label">Full Name</span>
                <input class="aegis-input" type="text" name="fullName" placeholder="Priya Nair" [(ngModel)]="fullName" required />
              </label>

              <label class="aegis-field">
                <span class="aegis-field-label">Email Address</span>
                <input class="aegis-input" type="email" name="email" placeholder="you@example.com" [(ngModel)]="email" required />
              </label>

              <label class="aegis-field">
                <span class="aegis-field-label">Phone Number</span>
                <input class="aegis-input tabular-nums" type="tel" name="phone" placeholder="+91 98765 43210" [(ngModel)]="phone" required />
              </label>

              <div class="aegis-field">
                <label class="aegis-field-label" for="reg-dob">Date of Birth</label>
                <p-datepicker
                  inputId="reg-dob"
                  name="dob"
                  [(ngModel)]="dobObj"
                  [maxDate]="maxDobDate"
                  dateFormat="dd-mm-yy"
                  placeholder="dd-mm-yyyy"
                  [showIcon]="true"
                  iconDisplay="input"
                  appendTo="body"
                  styleClass="mono"
                />
              </div>

              <div class="aegis-field">
                <label class="aegis-field-label" for="reg-gender">Gender</label>
                <p-select
                  inputId="reg-gender"
                  name="gender"
                  [options]="genderOptions"
                  optionLabel="label"
                  optionValue="value"
                  [(ngModel)]="gender"
                  [checkmark]="true"
                  appendTo="body"
                />
              </div>

              <label class="aegis-field">
                <span class="aegis-field-label">Password</span>
                <input class="aegis-input" type="password" name="password" placeholder="At least 8 characters" [(ngModel)]="password" required />
              </label>

              <label class="aegis-field">
                <span class="aegis-field-label">Confirm Password</span>
                <input class="aegis-input" type="password" name="confirmPassword" placeholder="Re-enter password" [(ngModel)]="confirmPassword" required />
              </label>

              <div class="span-2">
                <button type="submit" class="aegis-btn aegis-btn-primary submit-btn" [disabled]="loading()">
                  @if (loading()) {
                    <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
                    <span>Creating account...</span>
                  } @else {
                    <span>Create Account</span>
                    <i class="pi pi-arrow-right" aria-hidden="true"></i>
                  }
                </button>
              </div>
            </form>

            <footer class="auth-card-foot">
              <span>Already have an account?</span>
              <a routerLink="/login" class="accent-link">Sign In</a>
            </footer>
          </article>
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
      grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.15fr);
    }

    .auth-hero {
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 3rem;
      color: #ffffff;
      background:
        radial-gradient(ellipse 80% 60% at 15% 15%, rgba(16, 185, 129, 0.24), transparent 60%),
        radial-gradient(ellipse 65% 55% at 90% 90%, rgba(5, 150, 105, 0.2), transparent 55%),
        linear-gradient(155deg, #064e3b 0%, #05382b 52%, #0b1915 100%);
      border-right: 1px solid rgba(6, 78, 59, 0.35);
    }

    :host-context(html[data-theme='dark']) .auth-hero {
      background:
        radial-gradient(ellipse 75% 55% at 15% 15%, rgba(16, 185, 129, 0.14), transparent 60%),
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

    .hero-top,
    .hero-center,
    .hero-trust-line {
      position: relative;
      z-index: 2;
    }

    .hero-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .hero-logo {
      height: 40px;
    }

    .hero-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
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
    }

    .hero-center {
      max-width: 440px;
      display: flex;
      flex-direction: column;
      gap: 1.75rem;
    }

    .hero-copy h2 {
      font-size: 32px;
      line-height: 1.15;
      color: #ffffff;
      margin-bottom: 0.75rem;
    }

    .hero-copy p {
      font-size: 14.5px;
      line-height: 1.6;
      color: rgba(209, 250, 229, 0.82);
    }

    .steps-card {
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06);
      backdrop-filter: blur(10px);
      padding: 1.35rem;
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }

    .step-row {
      display: flex;
      align-items: flex-start;
      gap: 0.85rem;
    }

    .step-num {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.2);
      background: rgba(255, 255, 255, 0.1);
      color: #d1fae5;
      font-size: 11.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .step-active {
      background: #a7f3d0;
      border-color: #a7f3d0;
      color: #064e3b;
    }

    .step-title {
      font-weight: 600;
      font-size: 13px;
      color: #ffffff;
    }

    .step-sub {
      font-size: 12px;
      color: rgba(209, 250, 229, 0.72);
    }

    .hero-trust-line {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 12px;
      color: rgba(209, 250, 229, 0.78);
      padding-top: 1.15rem;
      border-top: 1px solid rgba(255, 255, 255, 0.12);
    }

    .hero-trust-line i {
      color: #6ee7b7;
    }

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

    .panel-top {
      display: flex;
      align-items: center;
      justify-content: flex-end;
    }

    .mobile-only-logo {
      display: none;
    }

    .panel-main {
      width: 100%;
      max-width: 560px;
      margin: auto;
      padding: 1.25rem 0;
    }

    .auth-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: 16px;
      padding: 2rem;
      box-shadow: var(--shadow-elevated);
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }

    .auth-card-head h1 {
      font-size: 25px;
      font-weight: 700;
      margin-bottom: 0.25rem;
    }

    .auth-card-head p {
      font-size: 13.5px;
      color: var(--text-secondary);
    }

    .reg-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.95rem;
    }

    .span-2 {
      grid-column: span 2;
    }

    .submit-btn {
      width: 100%;
      min-height: 44px;
      margin-top: 0.3rem;
    }

    .auth-card-foot {
      padding-top: 1.1rem;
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

    .panel-foot {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: var(--text-muted);
    }

    @media (max-width: 1023px) {
      .auth-layout {
        grid-template-columns: 1fr;
      }

      .auth-hero {
        display: none;
      }

      .auth-panel {
        padding: 1.25rem;
      }

      .panel-top {
        justify-content: space-between;
      }

      .mobile-only-logo {
        display: inline-flex;
      }

      .reg-grid {
        grid-template-columns: 1fr;
      }

      .span-2 {
        grid-column: span 1;
      }
    }
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly theme = inject(ThemeService);

  fullName = '';
  email = '';
  phone = '';
  dobObj: Date | null = null;
  readonly maxDobDate = new Date();
  gender: PatientGender = 'female';
  readonly genderOptions: Array<{ label: string; value: PatientGender }> = [
    { label: 'Female', value: 'female' },
    { label: 'Male', value: 'male' },
    { label: 'Non-binary / Other', value: 'other' },
    { label: 'Prefer not to say', value: 'prefer_not_to_say' },
  ];
  password = '';
  confirmPassword = '';

  readonly loading = signal(false);
  readonly error = signal('');

  async submit(): Promise<void> {
    this.error.set('');
    const dob = toIsoDate(this.dobObj);
    if (!dob) {
      this.error.set('Please select your date of birth.');
      return;
    }
    if (this.password.length < 8) {
      this.error.set('Password must be at least 8 characters.');
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error.set('Passwords do not match.');
      return;
    }

    this.loading.set(true);
    try {
      await this.auth.register({
        fullName: this.fullName.trim(),
        email: this.email.trim(),
        phone: this.phone.trim(),
        dob,
        gender: this.gender,
        password: this.password,
      });
      await this.router.navigate(['/dashboard']);
    } catch (err) {
      this.error.set(extractApiError(err, 'Could not complete registration.'));
    } finally {
      this.loading.set(false);
    }
  }
}
