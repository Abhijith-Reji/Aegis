import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type { AppointmentRecord, PagedResponse } from '../../core/models/api.models';
import { formatReadableDate, statusBadgeClass, statusLabel } from '../../core/utils/format';

@Component({
  selector: 'app-my-appointments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="aegis-page">
      <div class="aegis-toolbar">
        <div>
          <h2 style="font-size:17px">Consultation Bookings</h2>
          <p class="aegis-muted" style="font-size:12.5px">
            All times displayed in clinic timezone {{ auth.clinicSettings().clinicTimezone }}.
          </p>
        </div>
        <a routerLink="/book" class="aegis-btn aegis-btn-primary">
          <i class="pi pi-calendar-plus" aria-hidden="true"></i>
          <span>Book New Appointment</span>
        </a>
      </div>

      <div class="tab-strip" role="tablist">
        <button
          type="button"
          role="tab"
          class="tab-btn"
          [class.active]="tab() === 'upcoming'"
          (click)="tab.set('upcoming')"
        >
          Upcoming <span class="tab-count">{{ upcoming().length }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="tab-btn"
          [class.active]="tab() === 'past'"
          (click)="tab.set('past')"
        >
          Past &amp; Cancelled <span class="tab-count">{{ past().length }}</span>
        </button>
      </div>

      @if (loading()) {
        <div class="aegis-card aegis-empty">Loading your appointments...</div>
      } @else if (tab() === 'upcoming') {
        <div class="cards-stack">
          @for (item of upcoming(); track item.id) {
            <article class="aegis-card appt-card">
              <div class="appt-left">
                <div class="token-box">
                  <span class="t-lbl">TOKEN</span>
                  <span class="t-num mono">{{ item.tokenLabel }}</span>
                </div>
                <div class="appt-meta">
                  <div class="appt-doc">
                    <strong>{{ item.doctorName }}</strong>
                    <span class="status-badge" [class]="badgeClass(item.status)">{{ label(item.status) }}</span>
                  </div>
                  <div class="aegis-muted" style="font-size:13px">
                    {{ item.doctorSpecialty }}{{ item.roomNumber ? ' • ' + item.roomNumber : '' }}
                  </div>
                  <div class="appt-when mono">
                    <span><i class="pi pi-calendar" aria-hidden="true"></i> {{ formatDate(item.appointmentDate) }}</span>
                    <span><i class="pi pi-clock" aria-hidden="true"></i> {{ item.formattedTime }}</span>
                  </div>
                </div>
              </div>
              <button type="button" class="aegis-btn aegis-btn-danger-outline" (click)="cancel(item)">
                Cancel Appointment
              </button>
            </article>
          } @empty {
            <div class="aegis-card aegis-empty">
              <i class="pi pi-calendar" style="font-size:1.6rem"></i>
              <strong>No upcoming appointments</strong>
              <span>Book your next consultation token in seconds.</span>
              <a routerLink="/book" class="aegis-btn aegis-btn-primary" style="margin-top:0.5rem">Book Appointment</a>
            </div>
          }
        </div>
      } @else {
        <section class="aegis-card-flush">
          <div class="aegis-table-wrap">
            <table class="aegis-table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Doctor &amp; Specialty</th>
                  <th>Date &amp; Time</th>
                  <th>Status</th>
                  <th style="text-align:right">Action</th>
                </tr>
              </thead>
              <tbody>
                @for (item of past(); track item.id) {
                  <tr>
                    <td class="mono" style="font-weight:600">{{ item.tokenLabel }}</td>
                    <td>
                      <div style="font-weight:600">{{ item.doctorName }}</div>
                      <div class="aegis-muted" style="font-size:12px">{{ item.doctorSpecialty }}</div>
                    </td>
                    <td class="mono aegis-muted">{{ formatDate(item.appointmentDate) }} • {{ item.formattedTime }}</td>
                    <td><span class="status-badge" [class]="badgeClass(item.status)">{{ label(item.status) }}</span></td>
                    <td style="text-align:right">
                      <a [routerLink]="['/book']" [queryParams]="{ doctorId: item.doctorId }" class="aegis-btn aegis-btn-secondary aegis-btn-sm">
                        Rebook
                      </a>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5"><div class="aegis-empty">No past or cancelled visits yet.</div></td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>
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
      padding: 0.65rem 0.9rem;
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
    .tab-count {
      padding: 0.08rem 0.45rem;
      border-radius: 9999px;
      background: var(--bg-surface-subtle);
      font-size: 11px;
      font-family: var(--font-mono);
    }
    .cards-stack {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .appt-card {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .appt-left {
      display: flex;
      align-items: center;
      gap: 1.15rem;
      flex-wrap: wrap;
    }
    .token-box {
      min-width: 96px;
      padding: 0.65rem 0.85rem;
      border-radius: 12px;
      border: 1px solid var(--primary-soft-border);
      background: var(--primary-soft);
      text-align: center;
      display: flex;
      flex-direction: column;
    }
    .t-lbl {
      font-size: 10px;
      font-weight: 700;
      color: var(--primary-soft-text);
      letter-spacing: 0.06em;
    }
    .t-num {
      font-size: 19px;
      font-weight: 700;
      color: var(--text-primary);
    }
    .appt-meta {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .appt-doc {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      font-size: 15px;
    }
    .appt-when {
      display: flex;
      flex-wrap: wrap;
      gap: 0.9rem;
      font-size: 12px;
      color: var(--text-primary);
      margin-top: 0.15rem;
    }
    .appt-when i {
      font-size: 11.5px;
      color: var(--text-muted);
      margin-right: 0.2rem;
    }
  `,
})
export class MyAppointmentsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly all = signal<AppointmentRecord[]>([]);
  readonly loading = signal(false);
  readonly tab = signal<'upcoming' | 'past'>('upcoming');

  readonly upcoming = computed(() =>
    this.all().filter((a) => a.status === 'BOOKED' || a.status === 'CHECKED_IN'),
  );
  readonly past = computed(() =>
    this.all().filter((a) => a.status === 'COMPLETED' || a.status === 'CANCELLED'),
  );

  badgeClass = statusBadgeClass;
  label = statusLabel;
  formatDate = formatReadableDate;

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.get<PagedResponse<AppointmentRecord>>('/appointments', {
        scope: 'mine',
        page: 1,
        pageSize: 100,
      });
      this.all.set(res.items);
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Error', detail: extractApiError(err) });
    } finally {
      this.loading.set(false);
    }
  }

  async cancel(item: AppointmentRecord): Promise<void> {
    if (!window.confirm(`Cancel token ${item.tokenLabel} with ${item.doctorName}?`)) return;
    try {
      await this.api.put(`/appointments/${item.id}/cancel`, {});
      this.toast.add({
        severity: 'success',
        summary: 'Appointment Cancelled',
        detail: `${item.tokenLabel} has been released.`,
      });
      await this.load();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Failed', detail: extractApiError(err) });
    }
  }
}
