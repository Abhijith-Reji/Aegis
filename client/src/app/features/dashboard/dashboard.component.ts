import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type { DashboardSummary } from '../../core/models/api.models';
import { formatReadableDate, statusBadgeClass, statusLabel } from '../../core/utils/format';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="aegis-page">
      @if (loading()) {
        <div class="aegis-card aegis-empty">
          <i class="pi pi-spin pi-spinner" style="font-size:1.5rem"></i>
          <span>Loading live clinic overview...</span>
        </div>
      } @else if (summary(); as s) {
        @if (s.role === 'patient') {
          <!-- ================= PATIENT DASHBOARD ================= -->
          @if (s.nextAppointment; as next) {
            <section class="aegis-card hero-appt">
              <div class="hero-appt-left">
                <div class="hero-token">
                  <span class="ht-lbl">TOKEN</span>
                  <span class="ht-num mono">{{ next.tokenLabel }}</span>
                </div>
                <div>
                  <div class="hero-doc-row">
                    <h2>{{ next.doctorName }}</h2>
                    <span class="status-badge" [class]="badgeClass(next.status)">{{ label(next.status) }}</span>
                  </div>
                  <p class="aegis-muted" style="font-size:13.5px">
                    {{ next.doctorSpecialty }}{{ next.roomNumber ? ' • ' + next.roomNumber : '' }}
                  </p>
                  <div class="hero-when mono">
                    <span><i class="pi pi-calendar" aria-hidden="true"></i> {{ formatDate(next.appointmentDate) }}</span>
                    <span><i class="pi pi-clock" aria-hidden="true"></i> {{ next.formattedTime }}</span>
                  </div>
                </div>
              </div>
              <div class="hero-actions">
                <a routerLink="/my-appointments" class="aegis-btn aegis-btn-secondary">View Details</a>
                <button type="button" class="aegis-btn aegis-btn-danger-outline" (click)="cancelNext(next.id, next.tokenLabel)">Cancel</button>
              </div>
            </section>
          }

          <section class="kpi-grid-3">
            <article class="aegis-card kpi-card">
              <span class="kpi-label">Total Visits</span>
              <div class="kpi-row">
                <span class="kpi-value tabular-nums">{{ s.totalVisits ?? 0 }}</span>
                <span class="aegis-muted" style="font-size:12px">All time</span>
              </div>
            </article>
            <article class="aegis-card kpi-card">
              <span class="kpi-label">Upcoming Visits</span>
              <div class="kpi-row">
                <span class="kpi-value tabular-nums">{{ s.upcomingCount ?? 0 }}</span>
                <span style="font-size:12px;color:var(--primary-soft-text);font-weight:600">Active bookings</span>
              </div>
            </article>
            <article class="aegis-card kpi-card">
              <span class="kpi-label">Clinic Timezone</span>
              <div class="kpi-row">
                <span class="kpi-value mono" style="font-size:19px">{{ s.timezone }}</span>
              </div>
            </article>
          </section>

          <section class="aegis-card quick-cta">
            <div>
              <h2>Schedule Your Next Consultation</h2>
              <p class="aegis-muted" style="font-size:13px">
                Choose your specialist, check live slot availability, and reserve your clinic token.
              </p>
            </div>
            <a routerLink="/book" class="aegis-btn aegis-btn-primary">
              <i class="pi pi-calendar-plus" aria-hidden="true"></i>
              <span>Book New Appointment</span>
            </a>
          </section>

          <section class="aegis-card-flush">
            <div class="card-head">
              <div>
                <h2>Recent Visit History</h2>
                <p class="aegis-muted" style="font-size:12.5px">Completed, upcoming, and cancelled appointments</p>
              </div>
              <a routerLink="/my-appointments" class="link-cta">View full history</a>
            </div>
            <div class="aegis-table-wrap">
              <table class="aegis-table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Clinician &amp; Specialty</th>
                    <th>Date &amp; Time</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (visit of s.recentVisits ?? []; track visit.id) {
                    <tr>
                      <td class="mono" style="font-weight:600">{{ visit.tokenLabel }}</td>
                      <td>
                        <div style="font-weight:600">{{ visit.doctorName }}</div>
                        <div class="aegis-muted" style="font-size:12px">{{ visit.doctorSpecialty }}</div>
                      </td>
                      <td class="mono aegis-muted">{{ formatDate(visit.appointmentDate) }} • {{ visit.formattedTime }}</td>
                      <td><span class="status-badge" [class]="badgeClass(visit.status)">{{ label(visit.status) }}</span></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="4"><div class="aegis-empty">No visits recorded yet. Book your first appointment above.</div></td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        } @else {
          <!-- ================= ADMIN / STAFF DASHBOARD ================= -->
          <div class="aegis-toolbar">
            <div class="live-indicator">
              <span class="live-dot"></span>
              <span>Live clinic queue for {{ formatDate(s.today) }} • {{ s.kpis?.activeDoctors ?? 0 }} active clinicians</span>
            </div>
            <div class="cta-row">
              <a routerLink="/schedules" class="aegis-btn aegis-btn-secondary">
                <i class="pi pi-clock" aria-hidden="true"></i>
                <span>Manage Schedules</span>
              </a>
              <a routerLink="/book" class="aegis-btn aegis-btn-primary">
                <i class="pi pi-calendar-plus" aria-hidden="true"></i>
                <span>Book Appointment</span>
              </a>
            </div>
          </div>

          <section class="kpi-grid-4">
            <article class="aegis-card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Today's Appointments</span>
                <i class="pi pi-calendar" style="color:var(--primary-soft-text)" aria-hidden="true"></i>
              </div>
              <div class="kpi-row">
                <span class="kpi-value tabular-nums">{{ s.kpis?.todayTotal ?? 0 }}</span>
                <span class="aegis-muted" style="font-size:12px">{{ s.kpis?.completed ?? 0 }} completed</span>
              </div>
            </article>
            <article class="aegis-card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Checked-In Count</span>
                <i class="pi pi-user-check" style="color:var(--st-checkedin-text)" aria-hidden="true"></i>
              </div>
              <div class="kpi-row">
                <span class="kpi-value tabular-nums">{{ s.kpis?.checkedIn ?? 0 }}</span>
                <span class="status-badge badge-checked-in">Checked-In</span>
              </div>
            </article>
            <article class="aegis-card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Waiting Queue</span>
                <i class="pi pi-clock" style="color:var(--st-booked-text)" aria-hidden="true"></i>
              </div>
              <div class="kpi-row">
                <span class="kpi-value tabular-nums">{{ s.kpis?.waitingQueue ?? 0 }}</span>
                <span class="aegis-muted" style="font-size:12px">Booked today</span>
              </div>
            </article>
            <article class="aegis-card kpi-card">
              <div class="kpi-top">
                <span class="kpi-label">Active Doctors</span>
                <i class="pi pi-heart" style="color:var(--primary-soft-text)" aria-hidden="true"></i>
              </div>
              <div class="kpi-row">
                <span class="kpi-value tabular-nums">{{ s.kpis?.activeDoctors ?? 0 }}</span>
                <span class="aegis-muted" style="font-size:12px">Of {{ s.kpis?.totalDoctors ?? 0 }} total</span>
              </div>
            </article>
          </section>

          <div class="ops-grid">
            <section class="aegis-card">
              <div class="panel-head">
                <div>
                  <h2>Today's Queue Lane</h2>
                  <p class="aegis-muted" style="font-size:12.5px">Active tokens awaiting consultation today</p>
                </div>
                <a routerLink="/appointments" class="link-cta">View all</a>
              </div>
              <div class="queue-list">
                @for (item of s.queueLane ?? []; track item.id) {
                  <div class="queue-row">
                    <div class="queue-left">
                      <span class="status-badge mono" [class]="item.status === 'CHECKED_IN' ? 'badge-available' : 'badge-completed'">
                        {{ item.tokenLabel }}
                      </span>
                      <div>
                        <div style="font-weight:600;font-size:13.5px">{{ item.patientName }}</div>
                        <div class="aegis-muted" style="font-size:12px">
                          {{ item.doctorName }} • {{ item.doctorSpecialty }} • {{ item.formattedTime }}
                        </div>
                      </div>
                    </div>
                    <div class="queue-right">
                      <span class="status-badge" [class]="badgeClass(item.status)">{{ label(item.status) }}</span>
                      @if (item.status === 'BOOKED') {
                        <button type="button" class="aegis-btn aegis-btn-primary aegis-btn-sm" (click)="checkIn(item.id, item.tokenLabel)">
                          Check In
                        </button>
                      }
                    </div>
                  </div>
                } @empty {
                  <div class="aegis-empty">No active tokens in today's queue.</div>
                }
              </div>
            </section>

            <section class="aegis-card-flush">
              <div class="card-head">
                <div>
                  <h2>Recent Bookings</h2>
                  <p class="aegis-muted" style="font-size:12.5px">Latest appointment activity</p>
                </div>
              </div>
              <div class="aegis-table-wrap">
                <table class="aegis-table recent-table">
                  <thead>
                    <tr>
                      <th>Token</th>
                      <th>Patient</th>
                      <th>Time</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (b of s.recentBookings ?? []; track b.id) {
                      <tr>
                        <td class="mono" style="font-weight:600;white-space:nowrap">{{ b.tokenLabel }}</td>
                        <td>
                          <div style="font-weight:600">{{ b.patientName }}</div>
                          <div class="aegis-muted" style="font-size:11.5px">{{ b.doctorName }}</div>
                        </td>
                        <td class="mono aegis-muted" style="white-space:nowrap">{{ b.formattedTime }}</td>
                        <td><span class="status-badge" [class]="badgeClass(b.status)">{{ label(b.status) }}</span></td>
                      </tr>
                    } @empty {
                      <tr><td colspan="4"><div class="aegis-empty">No bookings recorded yet.</div></td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .live-indicator {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 13px;
      color: var(--text-secondary);
    }
    .live-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: var(--brand-shield);
    }
    .cta-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }
    .kpi-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 1rem;
    }
    .kpi-grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1rem;
    }
    .kpi-card {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .kpi-label {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-secondary);
    }
    .kpi-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .kpi-value {
      font-family: var(--font-display);
      font-size: 28px;
      font-weight: 700;
      color: var(--text-primary);
    }
    .ops-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
      gap: 1.25rem;
      align-items: start;
    }
    .recent-table th,
    .recent-table td {
      padding-left: 0.75rem;
      padding-right: 0.75rem;
    }
    .panel-head,
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1rem;
    }
    .card-head {
      padding: 1.15rem 1.25rem;
      margin-bottom: 0;
      border-bottom: 1px solid var(--border-subtle);
    }
    .panel-head h2,
    .card-head h2,
    .quick-cta h2 {
      font-size: 16px;
      font-weight: 700;
    }
    .link-cta {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--primary-soft-text);
    }
    .link-cta:hover {
      text-decoration: underline;
    }
    .queue-list {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .queue-row {
      border: 1px solid var(--border-subtle);
      border-radius: 12px;
      padding: 0.8rem 0.95rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      background: var(--bg-canvas);
    }
    .queue-left,
    .queue-right {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }
    .hero-appt {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .hero-appt-left {
      display: flex;
      align-items: center;
      gap: 1.25rem;
      flex-wrap: wrap;
    }
    .hero-token {
      min-width: 108px;
      padding: 0.85rem 1.1rem;
      border-radius: 14px;
      background: var(--primary);
      color: #ffffff;
      text-align: center;
      display: flex;
      flex-direction: column;
    }
    .ht-lbl {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      opacity: 0.85;
    }
    .ht-num {
      font-size: 22px;
      font-weight: 700;
    }
    .hero-doc-row {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }
    .hero-doc-row h2 {
      font-size: 20px;
    }
    .hero-when {
      display: flex;
      flex-wrap: wrap;
      gap: 0.9rem;
      font-size: 12.5px;
      margin-top: 0.35rem;
    }
    .hero-when i {
      color: var(--text-muted);
      margin-right: 0.2rem;
    }
    .hero-actions {
      display: flex;
      gap: 0.6rem;
    }
    .quick-cta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    @media (max-width: 1100px) {
      .kpi-grid-4 {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .ops-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 640px) {
      .kpi-grid-4,
      .kpi-grid-3 {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly summary = signal<DashboardSummary | null>(null);
  readonly loading = signal(false);

  badgeClass = statusBadgeClass;
  label = statusLabel;
  formatDate = formatReadableDate;

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const data = await this.api.get<DashboardSummary>('/dashboard/summary');
      this.summary.set(data);
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Load failed', detail: extractApiError(err) });
    } finally {
      this.loading.set(false);
    }
  }

  async checkIn(id: string, tokenLabel: string): Promise<void> {
    try {
      await this.api.put(`/appointments/${id}/status`, { status: 'CHECKED_IN' });
      this.toast.add({ severity: 'success', summary: 'Checked In', detail: `${tokenLabel} moved to waiting queue.` });
      await this.load();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Failed', detail: extractApiError(err) });
    }
  }

  async cancelNext(id: string, tokenLabel: string): Promise<void> {
    if (!window.confirm(`Cancel your upcoming appointment ${tokenLabel}?`)) return;
    try {
      await this.api.put(`/appointments/${id}/cancel`, {});
      this.toast.add({ severity: 'success', summary: 'Cancelled', detail: `${tokenLabel} cancelled.` });
      await this.load();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Failed', detail: extractApiError(err) });
    }
  }
}
