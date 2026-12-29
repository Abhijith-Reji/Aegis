import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type {
  AppointmentRecord,
  AppointmentStatus,
  Doctor,
  PagedResponse,
} from '../../core/models/api.models';
import {
  formatReadableDate,
  statusBadgeClass,
  statusLabel,
  todayInTimezone,
} from '../../core/utils/format';

@Component({
  selector: 'app-appointments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="aegis-page">
      <div class="aegis-toolbar">
        <div>
          <h2 style="font-size:17px">Clinic Token Queue &amp; Bookings</h2>
          <p class="aegis-muted" style="font-size:12.5px">
            Manage patient check-ins, consultations, and cancellations across all rooms.
          </p>
        </div>
        <a routerLink="/book" class="aegis-btn aegis-btn-primary">
          <i class="pi pi-plus" aria-hidden="true"></i>
          <span>Book Appointment</span>
        </a>
      </div>

      <!-- Filter Bar -->
      <section class="aegis-filter-bar">
        <label class="aegis-field" style="flex:1;min-width:200px">
          <span class="aegis-field-label">Search Patient or Token</span>
          <input class="aegis-input" placeholder="e.g. Priya or T-014" [(ngModel)]="search" (keyup.enter)="reload(1)" />
        </label>
        <label class="aegis-field">
          <span class="aegis-field-label">Date</span>
          <input class="aegis-input mono" type="date" [(ngModel)]="dateFilter" (ngModelChange)="reload(1)" />
        </label>
        <label class="aegis-field" style="min-width:190px">
          <span class="aegis-field-label">Doctor</span>
          <select class="aegis-select" [(ngModel)]="doctorFilter" (ngModelChange)="reload(1)">
            <option value="">All Doctors</option>
            @for (doc of doctors(); track doc.id) {
              <option [value]="doc.id">{{ doc.name }}</option>
            }
          </select>
        </label>
        <label class="aegis-field" style="min-width:160px">
          <span class="aegis-field-label">Status</span>
          <select class="aegis-select" [(ngModel)]="statusFilter" (ngModelChange)="reload(1)">
            <option value="">All Statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="CHECKED_IN">Checked-In</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <button type="button" class="aegis-btn aegis-btn-secondary" (click)="resetFilters()">Reset</button>
      </section>

      <section class="aegis-card-flush">
        <div class="aegis-table-wrap">
          <table class="aegis-table">
            <thead>
              <tr>
                <th>Token</th>
                <th>Patient</th>
                <th>Doctor &amp; Specialty</th>
                <th>Date &amp; Time</th>
                <th>Status</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr><td colspan="6" class="aegis-muted" style="text-align:center;padding:2rem">Loading appointments...</td></tr>
              } @else {
                @for (row of items(); track row.id) {
                  <tr>
                    <td><span class="status-badge badge-available mono">{{ row.tokenLabel }}</span></td>
                    <td>
                      <div style="font-weight:600">{{ row.patientName }}</div>
                      <div class="aegis-muted mono" style="font-size:11.5px">{{ row.patientMrn }} • {{ row.patientPhone }}</div>
                    </td>
                    <td>
                      <div style="font-weight:500">{{ row.doctorName }}</div>
                      <div class="aegis-muted" style="font-size:12px">{{ row.doctorSpecialty }}{{ row.roomNumber ? ' • ' + row.roomNumber : '' }}</div>
                    </td>
                    <td class="mono">
                      <div>{{ formatDate(row.appointmentDate) }}</div>
                      <div class="aegis-muted" style="font-size:11.5px">{{ row.formattedTime }}</div>
                    </td>
                    <td>
                      <span class="status-badge" [class]="badgeClass(row.status)">
                        {{ label(row.status) }}
                      </span>
                    </td>
                    <td style="text-align:right">
                      <div class="row-actions">
                        <button
                          type="button"
                          class="aegis-btn aegis-btn-amber-outline aegis-btn-sm"
                          [disabled]="row.status !== 'BOOKED'"
                          (click)="updateStatus(row, 'CHECKED_IN')"
                        >
                          Check-In
                        </button>
                        <button
                          type="button"
                          class="aegis-btn aegis-btn-secondary aegis-btn-sm"
                          [disabled]="row.status !== 'CHECKED_IN' && row.status !== 'BOOKED'"
                          (click)="updateStatus(row, 'COMPLETED')"
                        >
                          Complete
                        </button>
                        <button
                          type="button"
                          class="aegis-btn aegis-btn-danger-outline aegis-btn-sm"
                          [disabled]="row.status === 'COMPLETED' || row.status === 'CANCELLED'"
                          (click)="cancel(row)"
                        >
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6"><div class="aegis-empty">No appointments match the selected filters.</div></td></tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="aegis-pagination">
          <span class="tabular-nums">Showing {{ items().length }} of {{ total() }} appointments • Page {{ page() }}</span>
          <div class="row-actions">
            <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" [disabled]="page() <= 1" (click)="reload(page() - 1)">Previous</button>
            <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" [disabled]="page() * pageSize >= total()" (click)="reload(page() + 1)">Next</button>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: `
    .row-actions {
      display: inline-flex;
      gap: 0.4rem;
      flex-wrap: nowrap;
    }
  `,
})
export class AppointmentsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  private readonly auth = inject(AuthService);

  readonly doctors = signal<Doctor[]>([]);
  readonly items = signal<AppointmentRecord[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 15;
  readonly loading = signal(false);

  search = '';
  dateFilter = '';
  doctorFilter = '';
  statusFilter = '';

  badgeClass = statusBadgeClass;
  label = statusLabel;
  formatDate = formatReadableDate;

  async ngOnInit(): Promise<void> {
    this.dateFilter = todayInTimezone(this.auth.clinicSettings().clinicTimezone);
    try {
      const docs = await this.api.get<{ items: Doctor[] }>('/doctors');
      this.doctors.set(docs.items);
    } catch {}
    await this.reload(1);
  }

  resetFilters(): void {
    this.search = '';
    this.dateFilter = '';
    this.doctorFilter = '';
    this.statusFilter = '';
    void this.reload(1);
  }

  async reload(page: number): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.get<PagedResponse<AppointmentRecord>>('/appointments', {
        scope: 'all',
        search: this.search.trim() || undefined,
        date: this.dateFilter || undefined,
        doctorId: this.doctorFilter || undefined,
        status: this.statusFilter || undefined,
        page,
        pageSize: this.pageSize,
      });
      this.items.set(res.items);
      this.total.set(res.total);
      this.page.set(res.page);
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Error', detail: extractApiError(err) });
    } finally {
      this.loading.set(false);
    }
  }

  async updateStatus(row: AppointmentRecord, status: Extract<AppointmentStatus, 'CHECKED_IN' | 'COMPLETED'>): Promise<void> {
    try {
      await this.api.put(`/appointments/${row.id}/status`, { status });
      this.toast.add({
        severity: 'success',
        summary: 'Updated',
        detail: `${row.tokenLabel} marked as ${this.label(status)}.`,
      });
      await this.reload(this.page());
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Action failed', detail: extractApiError(err) });
    }
  }

  async cancel(row: AppointmentRecord): Promise<void> {
    if (!window.confirm(`Cancel appointment ${row.tokenLabel} for ${row.patientName}?`)) return;
    try {
      await this.api.put(`/appointments/${row.id}/cancel`, {});
      this.toast.add({
        severity: 'success',
        summary: 'Cancelled',
        detail: `${row.tokenLabel} cancelled and slot released.`,
      });
      await this.reload(this.page());
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Cancel failed', detail: extractApiError(err) });
    }
  }
}
