import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type {
  DayOfWeek,
  Doctor,
  HolidayBlock,
  ScheduleRule,
} from '../../core/models/api.models';
import { formatReadableDate, todayInTimezone } from '../../core/utils/format';

const ALL_DAYS: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

interface EditableDayRow {
  dayOfWeek: DayOfWeek;
  isActive: boolean;
  startTime: string;
  endTime: string;
  breakStartTime: string;
  breakEndTime: string;
}

@Component({
  selector: 'app-schedules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="aegis-page">
      <!-- Doctor Selector Bar -->
      <section class="aegis-filter-bar selector-bar">
        <label class="aegis-field" style="flex:1;min-width:240px;max-width:420px">
          <span class="aegis-field-label">Select Doctor</span>
          <select class="aegis-select" [(ngModel)]="selectedDoctorId" (ngModelChange)="onDoctorChange()">
            @for (doc of doctors(); track doc.id) {
              <option [value]="doc.id">
                {{ doc.name }} — {{ doc.specialty }} ({{ doc.intervalMinutes }}m slot)
              </option>
            }
          </select>
        </label>

        <span class="status-badge badge-completed mono">
          <i class="pi pi-globe" aria-hidden="true"></i>
          {{ auth.clinicSettings().clinicTimezone }}
        </span>

        <button
          type="button"
          class="aegis-btn aegis-btn-primary"
          [disabled]="savingSchedule() || !selectedDoctorId"
          (click)="saveSchedule()"
        >
          <i class="pi pi-save" aria-hidden="true"></i>
          <span>{{ savingSchedule() ? 'Saving...' : 'Save Weekly Schedule' }}</span>
        </button>
      </section>

      <!-- Weekly Recurring Schedule Table -->
      <section class="aegis-card-flush">
        <div class="card-head">
          <div>
            <h2>Weekly Recurring Schedule</h2>
            <p class="aegis-muted" style="font-size:12.5px">
              Tokens are automatically computed from shift hours minus break windows.
            </p>
          </div>
        </div>

        <div class="aegis-table-wrap">
          <table class="aegis-table schedules-table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Active</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Break Start</th>
                <th>Break End</th>
                <th style="text-align:right">Est. Tokens</th>
              </tr>
            </thead>
            <tbody>
              @for (row of dayRows(); track row.dayOfWeek) {
                <tr>
                  <td class="mono" style="font-weight:700">{{ row.dayOfWeek }}</td>
                  <td>
                    <label class="toggle-chip">
                      <input type="checkbox" [(ngModel)]="row.isActive" />
                      <span class="status-badge" [class]="row.isActive ? 'badge-available' : 'badge-break'">
                        {{ row.isActive ? 'Open' : 'Closed' }}
                      </span>
                    </label>
                  </td>
                  <td>
                    <input class="aegis-input time-input mono" type="time" [(ngModel)]="row.startTime" [disabled]="!row.isActive" />
                  </td>
                  <td>
                    <input class="aegis-input time-input mono" type="time" [(ngModel)]="row.endTime" [disabled]="!row.isActive" />
                  </td>
                  <td>
                    <input class="aegis-input time-input mono" type="time" [(ngModel)]="row.breakStartTime" [disabled]="!row.isActive" />
                  </td>
                  <td>
                    <input class="aegis-input time-input mono" type="time" [(ngModel)]="row.breakEndTime" [disabled]="!row.isActive" />
                  </td>
                  <td class="mono" style="text-align:right;font-weight:600;color:var(--primary-soft-text)">
                    {{ estimateTokens(row) }} tokens
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Holiday & Leave Blocking -->
      <section class="aegis-card-flush">
        <div class="card-head">
          <div>
            <h2>Holiday &amp; Leave Blocking</h2>
            <p class="aegis-muted" style="font-size:12.5px">
              Block clinic-wide public holidays or individual doctor leave dates from token booking.
            </p>
          </div>
        </div>

        <form class="holiday-form" (ngSubmit)="addHoliday()">
          <label class="aegis-field">
            <span class="aegis-field-label">Scope</span>
            <select class="aegis-select" name="scope" [(ngModel)]="newHolidayScope">
              <option value="doctor">Doctor Leave</option>
              <option value="clinic">Clinic Holiday</option>
            </select>
          </label>
          <label class="aegis-field">
            <span class="aegis-field-label">Blocked Date</span>
            <input class="aegis-input mono" type="date" name="blockedDate" [(ngModel)]="newHolidayDate" required />
          </label>
          <label class="aegis-field" style="flex:1;min-width:200px">
            <span class="aegis-field-label">Reason</span>
            <input class="aegis-input" name="reason" [(ngModel)]="newHolidayReason" placeholder="e.g. Conference leave or National holiday" required />
          </label>
          <button type="submit" class="aegis-btn aegis-btn-secondary" [disabled]="addingHoliday()">
            <i class="pi pi-plus" aria-hidden="true"></i>
            <span>Add Blocked Date</span>
          </button>
        </form>

        <div class="holiday-list">
          @for (block of holidays(); track block.id) {
            <div class="holiday-item">
              <div class="holiday-left">
                <span class="mono holiday-date">{{ formatDate(block.blockedDate) }}</span>
                <div>
                  <div style="font-weight:600;font-size:13.5px">{{ block.reason }}</div>
                  <div class="aegis-muted" style="font-size:12px">
                    {{ block.scope === 'clinic' ? 'All departments & clinicians' : (block.doctorName || 'Selected doctor') }}
                  </div>
                </div>
              </div>
              <div class="holiday-right">
                <span class="status-badge" [class]="block.scope === 'clinic' ? 'badge-cancelled' : 'badge-checked-in'">
                  {{ block.scope === 'clinic' ? 'Clinic Holiday' : 'Doctor Leave' }}
                </span>
                <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" (click)="removeHoliday(block.id)">
                  Remove
                </button>
              </div>
            </div>
          } @empty {
            <div class="aegis-empty">No upcoming holiday or leave blocks configured.</div>
          }
        </div>
      </section>
    </div>
  `,
  styles: `
    .selector-bar {
      justify-content: space-between;
      align-items: flex-end;
    }
    .card-head {
      padding: 1.15rem 1.25rem;
      border-bottom: 1px solid var(--border-subtle);
    }
    .card-head h2 {
      font-size: 16px;
      font-weight: 700;
    }
    .schedules-table th,
    .schedules-table td {
      padding-left: 0.6rem;
      padding-right: 0.6rem;
    }
    .time-input {
      width: 106px;
      min-height: 34px;
      padding: 0.3rem 0.45rem;
      font-size: 12.5px;
    }
    .toggle-chip {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      cursor: pointer;
    }
    .toggle-chip input {
      accent-color: var(--primary);
      width: 16px;
      height: 16px;
    }
    .holiday-form {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 0.75rem;
      padding: 1rem 1.25rem;
      background: var(--bg-canvas);
      border-bottom: 1px solid var(--border-subtle);
    }
    .holiday-list {
      display: flex;
      flex-direction: column;
    }
    .holiday-item {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.9rem 1.25rem;
      border-bottom: 1px solid var(--border-subtle);
    }
    .holiday-item:last-child {
      border-bottom: 0;
    }
    .holiday-left {
      display: flex;
      align-items: center;
      gap: 1.25rem;
    }
    .holiday-date {
      min-width: 132px;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-primary);
    }
    .holiday-right {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
  `,
})
export class SchedulesComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly doctorId = input<string>();

  readonly doctors = signal<Doctor[]>([]);
  readonly dayRows = signal<EditableDayRow[]>(this.defaultWeek());
  readonly holidays = signal<HolidayBlock[]>([]);
  readonly savingSchedule = signal(false);
  readonly addingHoliday = signal(false);

  selectedDoctorId = '';
  newHolidayScope: 'clinic' | 'doctor' = 'doctor';
  newHolidayDate = '';
  newHolidayReason = '';

  async ngOnInit(): Promise<void> {
    this.newHolidayDate = todayInTimezone(this.auth.clinicSettings().clinicTimezone);
    try {
      const res = await this.api.get<{ items: Doctor[] }>('/doctors');
      this.doctors.set(res.items);
      const initial = this.doctorId() && res.items.some((d) => d.id === this.doctorId())
        ? this.doctorId()!
        : (res.items[0]?.id ?? '');
      this.selectedDoctorId = initial;
      if (initial) await this.onDoctorChange();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Error', detail: extractApiError(err) });
    }
  }

  private defaultWeek(): EditableDayRow[] {
    return ALL_DAYS.map((day) => ({
      dayOfWeek: day,
      isActive: day !== 'SUN',
      startTime: '09:00',
      endTime: day === 'SAT' ? '13:00' : '17:00',
      breakStartTime: day === 'SAT' || day === 'SUN' ? '' : '13:00',
      breakEndTime: day === 'SAT' || day === 'SUN' ? '' : '14:00',
    }));
  }

  formatDate(iso: string): string {
    return formatReadableDate(iso);
  }

  estimateTokens(row: EditableDayRow): number {
    if (!row.isActive || !row.startTime || !row.endTime) return 0;
    const doc = this.doctors().find((d) => d.id === this.selectedDoctorId);
    const interval = doc?.intervalMinutes ?? 15;
    const cap = doc?.maxTokensPerSession ?? 24;
    const toMins = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return (h ?? 0) * 60 + (m ?? 0);
    };
    const start = toMins(row.startTime);
    const end = toMins(row.endTime);
    const bs = row.breakStartTime ? toMins(row.breakStartTime) : null;
    const be = row.breakEndTime ? toMins(row.breakEndTime) : null;
    let cursor = start;
    let count = 0;
    while (cursor + interval <= end && count < cap) {
      if (bs !== null && be !== null && cursor < be && cursor + interval > bs) {
        cursor = be;
        continue;
      }
      count += 1;
      cursor += interval;
    }
    return count;
  }

  async onDoctorChange(): Promise<void> {
    if (!this.selectedDoctorId) return;
    try {
      const [schedRes, holRes] = await Promise.all([
        this.api.get<{ items: ScheduleRule[] }>('/schedules', { doctorId: this.selectedDoctorId }),
        this.api.get<{ items: HolidayBlock[] }>('/schedules/holidays', { doctorId: this.selectedDoctorId }),
      ]);
      const byDay = new Map(schedRes.items.map((r) => [r.dayOfWeek, r]));
      this.dayRows.set(
        ALL_DAYS.map((day) => {
          const existing = byDay.get(day);
          if (existing) {
            return {
              dayOfWeek: day,
              isActive: existing.isActive,
              startTime: existing.startTime.slice(0, 5),
              endTime: existing.endTime.slice(0, 5),
              breakStartTime: existing.breakStartTime ? existing.breakStartTime.slice(0, 5) : '',
              breakEndTime: existing.breakEndTime ? existing.breakEndTime.slice(0, 5) : '',
            };
          }
          return {
            dayOfWeek: day,
            isActive: false,
            startTime: '09:00',
            endTime: '17:00',
            breakStartTime: '',
            breakEndTime: '',
          };
        }),
      );
      this.holidays.set(holRes.items);
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Load failed', detail: extractApiError(err) });
    }
  }

  async saveSchedule(): Promise<void> {
    this.savingSchedule.set(true);
    try {
      await this.api.put('/schedules/bulk', {
        doctorId: this.selectedDoctorId,
        days: this.dayRows().map((r) => ({
          dayOfWeek: r.dayOfWeek,
          isActive: r.isActive,
          startTime: r.startTime,
          endTime: r.endTime,
          breakStartTime: r.breakStartTime || null,
          breakEndTime: r.breakEndTime || null,
        })),
      });
      this.toast.add({ severity: 'success', summary: 'Saved', detail: 'Weekly schedule updated.' });
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: extractApiError(err) });
    } finally {
      this.savingSchedule.set(false);
    }
  }

  async addHoliday(): Promise<void> {
    if (!this.newHolidayDate || !this.newHolidayReason.trim()) return;
    this.addingHoliday.set(true);
    try {
      await this.api.post('/schedules/holidays', {
        scope: this.newHolidayScope,
        doctorId: this.newHolidayScope === 'doctor' ? this.selectedDoctorId : null,
        blockedDate: this.newHolidayDate,
        reason: this.newHolidayReason.trim(),
      });
      this.newHolidayReason = '';
      this.toast.add({ severity: 'success', summary: 'Added', detail: 'Blocked date added.' });
      await this.onDoctorChange();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Failed', detail: extractApiError(err) });
    } finally {
      this.addingHoliday.set(false);
    }
  }

  async removeHoliday(id: string): Promise<void> {
    try {
      await this.api.delete(`/schedules/holidays/${id}`);
      this.toast.add({ severity: 'success', summary: 'Removed', detail: 'Blocked date removed.' });
      await this.onDoctorChange();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Failed', detail: extractApiError(err) });
    }
  }
}
