import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type {
  DayOfWeek,
  Doctor,
  HolidayBlock,
  ScheduleRule,
} from '../../core/models/api.models';
import {
  formatReadableDate,
  parseIsoDate,
  parseTimeHHmm,
  toIsoDate,
  toTimeHHmm,
  todayInTimezone,
} from '../../core/utils/format';

const ALL_DAYS: DayOfWeek[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

interface EditableDayRow {
  dayOfWeek: DayOfWeek;
  isActive: boolean;
  startTime: Date | null;
  endTime: Date | null;
  breakStartTime: Date | null;
  breakEndTime: Date | null;
}

@Component({
  selector: 'app-schedules',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select, DatePicker],
  template: `
    <div class="aegis-page">
      <!-- Doctor Selector Bar -->
      <section class="aegis-filter-bar selector-bar">
        <div class="aegis-field selector-doctor">
          <label class="aegis-field-label" for="schedule-doctor">Select Doctor</label>
          <p-select
            inputId="schedule-doctor"
            [options]="doctorOptions()"
            optionLabel="label"
            optionValue="value"
            [(ngModel)]="selectedDoctorId"
            (ngModelChange)="onDoctorChange()"
            [checkmark]="true"
            appendTo="body"
            placeholder="Select doctor..."
          />
        </div>

        <div class="selector-actions">
          <span class="status-badge badge-completed mono tz-chip">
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
        </div>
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
                    <p-datepicker
                      [(ngModel)]="row.startTime"
                      [disabled]="!row.isActive"
                      [timeOnly]="true"
                      hourFormat="12"
                      [stepMinute]="5"
                      [showIcon]="true"
                      iconDisplay="input"
                      [readonlyInput]="true"
                      appendTo="body"
                      styleClass="aegis-time-dp"
                      placeholder="--:--"
                    >
                      <ng-template #inputicon let-clickCallBack="clickCallBack">
                        <i class="pi pi-clock p-datepicker-input-icon" (click)="clickCallBack($event)" aria-hidden="true"></i>
                      </ng-template>
                    </p-datepicker>
                  </td>
                  <td>
                    <p-datepicker
                      [(ngModel)]="row.endTime"
                      [disabled]="!row.isActive"
                      [timeOnly]="true"
                      hourFormat="12"
                      [stepMinute]="5"
                      [showIcon]="true"
                      iconDisplay="input"
                      [readonlyInput]="true"
                      appendTo="body"
                      styleClass="aegis-time-dp"
                      placeholder="--:--"
                    >
                      <ng-template #inputicon let-clickCallBack="clickCallBack">
                        <i class="pi pi-clock p-datepicker-input-icon" (click)="clickCallBack($event)" aria-hidden="true"></i>
                      </ng-template>
                    </p-datepicker>
                  </td>
                  <td>
                    <p-datepicker
                      [(ngModel)]="row.breakStartTime"
                      [disabled]="!row.isActive"
                      [timeOnly]="true"
                      hourFormat="12"
                      [stepMinute]="5"
                      [showIcon]="true"
                      iconDisplay="input"
                      [showClear]="true"
                      [readonlyInput]="true"
                      appendTo="body"
                      styleClass="aegis-time-dp"
                      placeholder="None"
                    >
                      <ng-template #inputicon let-clickCallBack="clickCallBack">
                        <i class="pi pi-clock p-datepicker-input-icon" (click)="clickCallBack($event)" aria-hidden="true"></i>
                      </ng-template>
                    </p-datepicker>
                  </td>
                  <td>
                    <p-datepicker
                      [(ngModel)]="row.breakEndTime"
                      [disabled]="!row.isActive"
                      [timeOnly]="true"
                      hourFormat="12"
                      [stepMinute]="5"
                      [showIcon]="true"
                      iconDisplay="input"
                      [showClear]="true"
                      [readonlyInput]="true"
                      appendTo="body"
                      styleClass="aegis-time-dp"
                      placeholder="None"
                    >
                      <ng-template #inputicon let-clickCallBack="clickCallBack">
                        <i class="pi pi-clock p-datepicker-input-icon" (click)="clickCallBack($event)" aria-hidden="true"></i>
                      </ng-template>
                    </p-datepicker>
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
          <div class="aegis-field" style="min-width:170px">
            <label class="aegis-field-label" for="holiday-scope">Scope</label>
            <p-select
              inputId="holiday-scope"
              name="scope"
              [options]="holidayScopeOptions"
              optionLabel="label"
              optionValue="value"
              [(ngModel)]="newHolidayScope"
              [checkmark]="true"
              appendTo="body"
            />
          </div>
          <div class="aegis-field" style="min-width:175px">
            <label class="aegis-field-label" for="holiday-date">Blocked Date</label>
            <p-datepicker
              inputId="holiday-date"
              name="blockedDate"
              [(ngModel)]="newHolidayDateObj"
              [minDate]="minHolidayDate"
              dateFormat="dd-mm-yy"
              [showIcon]="true"
              iconDisplay="input"
              appendTo="body"
              styleClass="mono"
            />
          </div>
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
      gap: 1rem;
    }
    .selector-doctor {
      flex: 1 1 280px;
      min-width: 240px;
      max-width: 440px;
    }
    .selector-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
      flex-shrink: 0;
    }
    .tz-chip {
      min-height: 40px;
      padding: 0 0.85rem;
      border-radius: 8px;
      font-size: 12px;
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
      padding-left: 0.55rem;
      padding-right: 0.55rem;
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
  readonly doctorOptions = computed(() =>
    this.doctors().map((d) => ({
      label: `${d.name} — ${d.specialty} (${d.intervalMinutes}m slot)`,
      value: d.id,
    })),
  );
  readonly holidayScopeOptions: Array<{ label: string; value: 'clinic' | 'doctor' }> = [
    { label: 'Doctor Leave', value: 'doctor' },
    { label: 'Clinic Holiday', value: 'clinic' },
  ];
  readonly dayRows = signal<EditableDayRow[]>(this.defaultWeek());
  readonly holidays = signal<HolidayBlock[]>([]);
  readonly savingSchedule = signal(false);
  readonly addingHoliday = signal(false);

  selectedDoctorId = '';
  newHolidayScope: 'clinic' | 'doctor' = 'doctor';
  newHolidayDateObj: Date | null = null;
  minHolidayDate: Date = new Date();
  newHolidayReason = '';

  async ngOnInit(): Promise<void> {
    const today = parseIsoDate(todayInTimezone(this.auth.clinicSettings().clinicTimezone)) ?? new Date();
    this.minHolidayDate = today;
    this.newHolidayDateObj = today;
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
      startTime: parseTimeHHmm('09:00'),
      endTime: parseTimeHHmm(day === 'SAT' ? '13:00' : '17:00'),
      breakStartTime: day === 'SAT' || day === 'SUN' ? null : parseTimeHHmm('13:00'),
      breakEndTime: day === 'SAT' || day === 'SUN' ? null : parseTimeHHmm('14:00'),
    }));
  }

  formatDate(iso: string): string {
    return formatReadableDate(iso);
  }

  estimateTokens(row: EditableDayRow): number {
    const startStr = toTimeHHmm(row.startTime);
    const endStr = toTimeHHmm(row.endTime);
    if (!row.isActive || !startStr || !endStr) return 0;
    const doc = this.doctors().find((d) => d.id === this.selectedDoctorId);
    const interval = doc?.intervalMinutes ?? 15;
    const cap = doc?.maxTokensPerSession ?? 24;
    const toMins = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return (h ?? 0) * 60 + (m ?? 0);
    };
    const start = toMins(startStr);
    const end = toMins(endStr);
    const bsStr = toTimeHHmm(row.breakStartTime);
    const beStr = toTimeHHmm(row.breakEndTime);
    const bs = bsStr ? toMins(bsStr) : null;
    const be = beStr ? toMins(beStr) : null;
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
              startTime: parseTimeHHmm(existing.startTime.slice(0, 5)),
              endTime: parseTimeHHmm(existing.endTime.slice(0, 5)),
              breakStartTime: existing.breakStartTime ? parseTimeHHmm(existing.breakStartTime.slice(0, 5)) : null,
              breakEndTime: existing.breakEndTime ? parseTimeHHmm(existing.breakEndTime.slice(0, 5)) : null,
            };
          }
          return {
            dayOfWeek: day,
            isActive: false,
            startTime: parseTimeHHmm('09:00'),
            endTime: parseTimeHHmm('17:00'),
            breakStartTime: null,
            breakEndTime: null,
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
          startTime: toTimeHHmm(r.startTime) || '09:00',
          endTime: toTimeHHmm(r.endTime) || '17:00',
          breakStartTime: toTimeHHmm(r.breakStartTime) || null,
          breakEndTime: toTimeHHmm(r.breakEndTime) || null,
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
    const blockedDate = toIsoDate(this.newHolidayDateObj);
    if (!blockedDate || !this.newHolidayReason.trim()) return;
    this.addingHoliday.set(true);
    try {
      await this.api.post('/schedules/holidays', {
        scope: this.newHolidayScope,
        doctorId: this.newHolidayScope === 'doctor' ? this.selectedDoctorId : null,
        blockedDate,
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
