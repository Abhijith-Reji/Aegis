import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type { ClinicSettings } from '../../core/models/api.models';
import {
  type TableDensity,
  type ThemeMode,
  ThemeService,
} from '../../core/theme/theme.service';

@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select],
  template: `
    <div class="aegis-page" style="max-width: 980px">
      <!-- Tabs -->
      <div class="tab-strip" role="tablist">
        @if (auth.isAdmin()) {
          <button
            type="button"
            role="tab"
            class="tab-btn"
            [class.active]="activeTab() === 'general'"
            (click)="activeTab.set('general')"
          >
            <i class="pi pi-sliders-h" aria-hidden="true"></i>
            <span>General</span>
            <span class="admin-chip">ADMIN</span>
          </button>
        }
        <button
          type="button"
          role="tab"
          class="tab-btn"
          [class.active]="activeTab() === 'theme'"
          (click)="activeTab.set('theme')"
        >
          <i class="pi pi-palette" aria-hidden="true"></i>
          <span>Theme</span>
        </button>
      </div>

      @if (activeTab() === 'general' && auth.isAdmin()) {
        <form class="aegis-card general-form" (ngSubmit)="saveGeneral()">
          <div>
            <h2>Clinic Configuration</h2>
            <p class="aegis-muted" style="font-size:13px">
              Controls booking constraints and authoritative clinic timezone across all portals.
            </p>
          </div>

          <div class="two-col">
            <label class="aegis-field">
              <span class="aegis-field-label">Clinic Name</span>
              <input class="aegis-input" name="clinicName" [(ngModel)]="clinicName" required />
            </label>
            <div class="aegis-field">
              <label class="aegis-field-label" for="settings-timezone">Clinic Timezone (IANA)</label>
              <p-select
                inputId="settings-timezone"
                name="clinicTimezone"
                [options]="timezoneOptions"
                optionLabel="label"
                optionValue="value"
                [(ngModel)]="clinicTimezone"
                [filter]="true"
                filterPlaceholder="Search timezone..."
                [checkmark]="true"
                appendTo="body"
                styleClass="mono"
                panelStyleClass="aegis-panel-mono"
              />
            </div>
          </div>

          <label class="aegis-field" style="max-width: 280px">
            <span class="aegis-field-label">Max Advance Booking Days</span>
            <input
              class="aegis-input mono"
              type="number"
              min="1"
              max="365"
              name="maxDays"
              [(ngModel)]="maxAdvanceBookingDays"
              required
            />
            <span class="aegis-muted" style="font-size:11.5px">
              Prevents scheduling tokens further ahead than this limit.
            </span>
          </label>

          <label class="aegis-field">
            <span class="aegis-field-label">Default Consultation Notice</span>
            <textarea class="aegis-textarea" name="notice" [(ngModel)]="defaultConsultationNotice"></textarea>
          </label>

          <div style="display:flex;justify-content:flex-end">
            <button type="submit" class="aegis-btn aegis-btn-primary" [disabled]="saving()">
              <i class="pi pi-save" aria-hidden="true"></i>
              <span>{{ saving() ? 'Saving...' : 'Save Settings' }}</span>
            </button>
          </div>
        </form>
      } @else {
        <!-- THEME TAB -->
        <section class="aegis-card theme-section">
          <div>
            <h2>Appearance Mode</h2>
            <p class="aegis-muted" style="font-size:13px">
              Choose how Aegis renders across your clinical workstation or patient portal.
            </p>
          </div>

          <div class="mode-grid">
            @for (opt of modeOptions; track opt.value) {
              <button
                type="button"
                class="mode-card"
                [class.selected]="theme.mode() === opt.value"
                (click)="setMode(opt.value)"
              >
                <div class="mode-preview" [class]="opt.previewClass">
                  <div class="mp-bar"></div>
                  <div class="mp-boxes"><span></span><span></span><span></span></div>
                </div>
                <div class="mode-foot">
                  <div>
                    <div class="mode-title">{{ opt.title }}</div>
                    <div class="mode-sub">{{ opt.desc }}</div>
                  </div>
                  <i
                    class="pi"
                    [class]="theme.mode() === opt.value ? 'pi-check-circle' : 'pi-circle'"
                    [style.color]="theme.mode() === opt.value ? 'var(--primary-soft-text)' : 'var(--text-muted)'"
                  ></i>
                </div>
              </button>
            }
          </div>
        </section>

        <div class="prefs-grid">
          <section class="aegis-card prefs-card">
            <h3>Visual Preferences</h3>
            <div class="pref-row">
              <div>
                <div class="pref-title">Table Row Density</div>
                <div class="aegis-muted" style="font-size:12px">Adjust spacing in queue &amp; directory tables</div>
              </div>
              <div class="seg-group">
                <button
                  type="button"
                  class="seg-btn"
                  [class.active]="theme.density() === 'compact'"
                  (click)="setDensity('compact')"
                >Compact</button>
                <button
                  type="button"
                  class="seg-btn"
                  [class.active]="theme.density() === 'comfortable'"
                  (click)="setDensity('comfortable')"
                >Comfortable</button>
              </div>
            </div>

            <label class="pref-row" style="cursor:pointer">
              <div>
                <div class="pref-title">Reduced Motion</div>
                <div class="aegis-muted" style="font-size:12px">Minimize transitions on modals and token grids</div>
              </div>
              <input
                type="checkbox"
                [checked]="theme.reducedMotion()"
                (change)="theme.setReducedMotion($any($event.target).checked)"
                style="width:18px;height:18px;accent-color:var(--primary)"
              />
            </label>
          </section>

          <section class="aegis-card prefs-card">
            <h3>Semantic Status Preview</h3>
            <p class="aegis-muted" style="font-size:12px">Live contrast check for clinical appointment &amp; token states</p>
            <div class="badge-strip">
              <span class="status-badge badge-available">Available</span>
              <span class="status-badge badge-selected">Selected</span>
              <span class="status-badge badge-booked">Booked</span>
              <span class="status-badge badge-checked-in">Checked-In</span>
              <span class="status-badge badge-completed">Completed</span>
              <span class="status-badge badge-cancelled">Cancelled</span>
              <span class="status-badge badge-break">Break / Blocked</span>
            </div>
          </section>
        </div>
      }
    </div>
  `,
  styles: `
    .tab-strip {
      display: flex;
      gap: 0.5rem;
      border-bottom: 1px solid var(--border-subtle);
    }
    .tab-btn {
      background: transparent;
      border: 0;
      border-bottom: 2px solid transparent;
      padding: 0.7rem 1rem;
      font-weight: 600;
      font-size: 13.5px;
      color: var(--text-secondary);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
    }
    .tab-btn.active {
      color: var(--primary-soft-text);
      border-bottom-color: var(--brand-shield);
    }
    .admin-chip {
      font-family: var(--font-mono);
      font-size: 10px;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: var(--bg-surface-subtle);
      color: var(--text-secondary);
    }
    .general-form,
    .theme-section {
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }
    .two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
    .mode-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }
    .mode-card {
      text-align: left;
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: 14px;
      padding: 0.85rem;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      transition: border-color 120ms ease;
    }
    .mode-card.selected {
      border-color: var(--brand-shield);
      box-shadow: 0 0 0 1px var(--brand-shield);
    }
    .mode-preview {
      height: 80px;
      border-radius: 10px;
      padding: 0.65rem;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border: 1px solid var(--border-subtle);
    }
    .pv-light {
      background: #f8fafc;
    }
    .pv-dark {
      background: #0f1115;
      border-color: #2a2f3a;
    }
    .pv-system {
      background: linear-gradient(90deg, #f8fafc 50%, #0f1115 50%);
    }
    .mp-bar {
      height: 10px;
      width: 48%;
      border-radius: 4px;
      background: #059669;
    }
    .mp-boxes {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 0.35rem;
    }
    .mp-boxes span {
      height: 28px;
      border-radius: 6px;
      background: rgba(148, 163, 184, 0.25);
      border: 1px solid rgba(148, 163, 184, 0.3);
    }
    .mode-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .mode-title {
      font-weight: 700;
      font-size: 13px;
      color: var(--text-primary);
    }
    .mode-sub {
      font-size: 11.5px;
      color: var(--text-secondary);
    }
    .prefs-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
    .prefs-card {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .prefs-card h3 {
      font-size: 15px;
      font-weight: 700;
    }
    .pref-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem 1rem;
      padding: 0.65rem 0;
      border-bottom: 1px solid var(--border-subtle);
    }
    .pref-row:last-child {
      border-bottom: 0;
    }
    .pref-title {
      font-weight: 600;
      font-size: 13px;
    }
    .seg-group {
      display: inline-flex;
      flex-shrink: 0;
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      overflow: hidden;
    }
    .seg-btn {
      border: 0;
      background: transparent;
      padding: 0.35rem 0.7rem;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
      white-space: nowrap;
      cursor: pointer;
    }
    .seg-btn.active {
      background: var(--primary);
      color: #ffffff;
    }
    .badge-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    @media (max-width: 767px) {
      .two-col,
      .mode-grid,
      .prefs-grid {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class SettingsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);

  readonly activeTab = signal<'general' | 'theme'>('theme');
  readonly saving = signal(false);

  readonly timezones = [
    'Asia/Kolkata',
    'UTC',
    'Asia/Dubai',
    'Asia/Singapore',
    'Europe/London',
    'America/New_York',
    'America/Los_Angeles',
  ];
  readonly timezoneOptions = this.timezones.map((tz) => ({ label: tz, value: tz }));

  readonly modeOptions: Array<{
    value: ThemeMode;
    title: string;
    desc: string;
    previewClass: string;
  }> = [
    { value: 'light', title: 'Light Mode', desc: 'High-clarity daylight clinical surface', previewClass: 'pv-light' },
    { value: 'dark', title: 'Dark Mode', desc: 'Low-glare charcoal zinc for dim rooms', previewClass: 'pv-dark' },
    { value: 'system', title: 'System Preference', desc: 'Sync automatically with OS theme', previewClass: 'pv-system' },
  ];

  clinicName = '';
  clinicTimezone = 'Asia/Kolkata';
  maxAdvanceBookingDays = 30;
  defaultConsultationNotice = '';

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      this.activeTab.set('general');
    }
    const s = this.auth.clinicSettings();
    this.clinicName = s.clinicName;
    this.clinicTimezone = s.clinicTimezone;
    this.maxAdvanceBookingDays = s.maxAdvanceBookingDays;
    this.defaultConsultationNotice = s.defaultConsultationNotice;
  }

  setMode(mode: ThemeMode): void {
    this.theme.setMode(mode);
  }

  setDensity(density: TableDensity): void {
    this.theme.setDensity(density);
  }

  async saveGeneral(): Promise<void> {
    this.saving.set(true);
    try {
      const updated = await this.api.put<ClinicSettings>('/settings', {
        clinicName: this.clinicName.trim(),
        clinicTimezone: this.clinicTimezone,
        maxAdvanceBookingDays: Number(this.maxAdvanceBookingDays),
        defaultConsultationNotice: this.defaultConsultationNotice.trim(),
      });
      this.auth.clinicSettings.set(updated);
      this.toast.add({ severity: 'success', summary: 'Saved', detail: 'Clinic settings updated.' });
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: extractApiError(err) });
    } finally {
      this.saving.set(false);
    }
  }
}
