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
import { Router } from '@angular/router';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type {
  Doctor,
  DoctorSlotsResponse,
  PagedResponse,
  Patient,
  SlotAlternative,
  SlotItem,
} from '../../core/models/api.models';
import {
  formatReadableDate,
  parseIsoDate,
  toIsoDate,
  todayInTimezone,
} from '../../core/utils/format';

@Component({
  selector: 'app-book',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select, DatePicker],
  template: `
    <div class="aegis-page">
      <!-- Top Selector Bar -->
      <section class="selector-card aegis-card">
        <div class="aegis-field">
          <label class="aegis-field-label" for="book-doctor">Clinician</label>
          <p-select
            inputId="book-doctor"
            [options]="doctorOptions()"
            optionLabel="label"
            optionValue="value"
            [(ngModel)]="selectedDoctorId"
            (ngModelChange)="loadSlots()"
            [checkmark]="true"
            appendTo="body"
            placeholder="Select clinician..."
          />
          @if (activeDoctor(); as doc) {
            <span class="field-hint">{{ doc.qualifications || doc.specialty }} • {{ doc.roomNumber || 'Clinic Room' }} • {{ doc.intervalMinutes }} min slots</span>
          }
        </div>

        <div class="aegis-field">
          <label class="aegis-field-label" for="book-date">Appointment Date</label>
          <p-datepicker
            inputId="book-date"
            [(ngModel)]="selectedDateObj"
            [minDate]="minDateObj()"
            [maxDate]="maxDateObj()"
            dateFormat="dd-mm-yy"
            [showIcon]="true"
            iconDisplay="input"
            [readonlyInput]="true"
            appendTo="body"
            styleClass="mono"
            (ngModelChange)="onDateChange($event)"
          />
          <span class="field-hint">
            {{ auth.clinicSettings().maxAdvanceBookingDays }}-day window • {{ auth.clinicSettings().clinicTimezone }}
          </span>
        </div>

        @if (auth.isStaffOrAdmin()) {
          <div class="aegis-field">
            <label class="aegis-field-label" for="book-patient">Patient (Staff Booking)</label>
            <p-select
              inputId="book-patient"
              [options]="patientOptions()"
              optionLabel="label"
              optionValue="value"
              [(ngModel)]="selectedPatientId"
              [filter]="true"
              filterPlaceholder="Search patient or MRN..."
              [checkmark]="true"
              appendTo="body"
              placeholder="Select patient..."
            />
            <span class="field-hint">Assign walk-in or phone booking</span>
          </div>
        }
      </section>

      <!-- Slots Full / Closed Alternative Suggestion Banner -->
      @if (slotData(); as sd) {
        @if (sd.isFull || sd.isClosed) {
          <section class="full-banner" role="status">
            <div class="full-banner-head">
              <i class="pi pi-calendar-times" aria-hidden="true"></i>
              <div>
                <h3>
                  @if (sd.isClosed) {
                    No consultations available on {{ formatDate(sd.date) }}
                  } @else {
                    All slots are booked for {{ sd.doctor.name }} on {{ formatDate(sd.date) }}
                  }
                </h3>
                <p>
                  @if (sd.closedReason) {
                    {{ sd.closedReason }}. Choose an alternative slot or clinician below to continue.
                  } @else {
                    No tokens remain for the selected date. Choose an alternative slot or colleague below.
                  }
                </p>
              </div>
            </div>

            @if (sd.alternatives.length > 0) {
              <div class="alt-grid">
                @for (alt of sd.alternatives; track alt.doctorId + alt.date) {
                  <button type="button" class="alt-card" (click)="applyAlternative(alt)">
                    <span class="alt-title">
                      {{ alt.type === 'DOCTOR' ? alt.doctorName : formatDate(alt.date) }}
                    </span>
                    <span class="alt-sub mono">
                      {{ alt.openTokens }} open • Next: {{ alt.firstAvailableLabel }}
                    </span>
                  </button>
                }
              </div>
            }
          </section>
        }
      }

      @if (error()) {
        <div class="aegis-alert aegis-alert-error">{{ error() }}</div>
      }

      <!-- Main Split Layout: Token Grid + Sticky Summary -->
      <div class="booking-grid">
        <section class="aegis-card token-panel">
          <div class="token-head">
            <div>
              <h2>Select Queue Token</h2>
              @if (slotData(); as sd) {
                <p class="aegis-muted" style="font-size:12.5px">
                  {{ sd.availableTokens }} of {{ sd.totalTokens }} tokens available for {{ formatDate(sd.date) }}
                </p>
              }
            </div>

            <div class="legend">
              <span class="status-badge badge-available">Available</span>
              <span class="status-badge badge-selected">Selected</span>
              <span class="status-badge badge-completed">Booked</span>
              <span class="status-badge badge-break">Break</span>
            </div>
          </div>

          @if (loadingSlots()) {
            <div class="aegis-empty">
              <i class="pi pi-spin pi-spinner" style="font-size:1.5rem"></i>
              <span>Loading real-time token availability...</span>
            </div>
          } @else if (slotData(); as sd) {
            @if (sd.slots.length === 0) {
              <div class="aegis-empty">
                <i class="pi pi-calendar-minus" style="font-size:1.6rem"></i>
                <span>{{ sd.closedReason || 'No slots scheduled for this date.' }}</span>
              </div>
            } @else {
              @if (morningSlots().length > 0) {
                <div class="session-group">
                  <div class="session-head">
                    <span><i class="pi pi-sun" aria-hidden="true"></i> Morning Session</span>
                    <span class="mono aegis-muted">{{ sd.timezone }}</span>
                  </div>
                  <div class="token-grid">
                    @for (slot of morningSlots(); track slot.tokenNumber) {
                      <button
                        type="button"
                        class="token-tile"
                        [class.is-available]="slot.selectable && selectedToken() !== slot.tokenNumber"
                        [class.is-selected]="selectedToken() === slot.tokenNumber"
                        [class.is-booked]="!slot.selectable"
                        [disabled]="!slot.selectable"
                        (click)="selectSlot(slot)"
                      >
                        <span class="mono token-num">T-{{ pad(slot.tokenNumber) }}</span>
                        <span class="mono token-time">{{ slot.formattedTime }}</span>
                      </button>
                    }
                  </div>
                </div>
              }

              @if (sd.breakWindow) {
                <div class="break-divider">
                  <span><i class="pi pi-ban" aria-hidden="true"></i> Break Window • {{ sd.breakWindow.start }} – {{ sd.breakWindow.end }}</span>
                  <span class="aegis-muted">No tokens issued</span>
                </div>
              }

              @if (afternoonSlots().length > 0) {
                <div class="session-group">
                  <div class="session-head">
                    <span><i class="pi pi-clock" aria-hidden="true"></i> Afternoon Session</span>
                    <span class="mono aegis-muted">{{ sd.timezone }}</span>
                  </div>
                  <div class="token-grid">
                    @for (slot of afternoonSlots(); track slot.tokenNumber) {
                      <button
                        type="button"
                        class="token-tile"
                        [class.is-available]="slot.selectable && selectedToken() !== slot.tokenNumber"
                        [class.is-selected]="selectedToken() === slot.tokenNumber"
                        [class.is-booked]="!slot.selectable"
                        [disabled]="!slot.selectable"
                        (click)="selectSlot(slot)"
                      >
                        <span class="mono token-num">T-{{ pad(slot.tokenNumber) }}</span>
                        <span class="mono token-time">{{ slot.formattedTime }}</span>
                      </button>
                    }
                  </div>
                </div>
              }
            }
          }
        </section>

        <!-- Sticky Booking Summary -->
        <aside class="aegis-card summary-card">
          <div>
            <h2>Booking Summary</h2>
            <p class="aegis-muted" style="font-size:12.5px">Review token allocation before confirming</p>
          </div>

          @if (selectedSlotObj(); as sel) {
            <div class="selected-ticket">
              <div>
                <div class="ticket-eyebrow">SELECTED TOKEN</div>
                <div class="mono ticket-num">T-{{ pad(sel.tokenNumber) }}</div>
              </div>
              <div style="text-align:right">
                <div class="mono ticket-time">{{ sel.formattedTime }}</div>
                <div class="ticket-int">{{ slotData()?.doctor?.intervalMinutes }} min interval</div>
              </div>
            </div>
          } @else {
            <div class="empty-ticket">
              <strong>No token selected</strong>
              <span>Pick an available slot from the grid</span>
            </div>
          }

          <div class="summary-rows">
            <div class="srow">
              <span class="aegis-muted">Clinician</span>
              <strong>{{ activeDoctor()?.name || '—' }}</strong>
            </div>
            @if (auth.isStaffOrAdmin()) {
              <div class="srow">
                <span class="aegis-muted">Patient</span>
                <strong>{{ activePatientLabel() }}</strong>
              </div>
            }
            <div class="srow">
              <span class="aegis-muted">Date</span>
              <strong>{{ formatDate(selectedDate) }}</strong>
            </div>
            <div class="srow">
              <span class="aegis-muted">Consultation Fee</span>
              <strong class="mono">₹{{ activeDoctor()?.consultationFee ?? 0 }}</strong>
            </div>
          </div>

          <label class="aegis-field">
            <span class="aegis-field-label">Visit Notes (optional)</span>
            <input class="aegis-input" [(ngModel)]="notes" placeholder="Reason for visit or follow-up" />
          </label>

          <button
            type="button"
            class="aegis-btn aegis-btn-primary confirm-btn"
            [disabled]="!canConfirm() || booking()"
            (click)="confirmBooking()"
          >
            @if (booking()) {
              <i class="pi pi-spin pi-spinner" aria-hidden="true"></i>
              <span>Reserving token...</span>
            } @else {
              <i class="pi pi-check-circle" aria-hidden="true"></i>
              <span>Confirm Booking</span>
            }
          </button>

          <p class="aegis-muted" style="font-size:11.5px;text-align:center">
            {{ auth.clinicSettings().defaultConsultationNotice }}
          </p>
        </aside>
      </div>

      <!-- Mobile Sticky Confirmation Bar -->
      @if (selectedSlotObj(); as sel) {
        <div class="mobile-sticky-bar">
          <div>
            <div class="mono" style="font-weight:700;font-size:13.5px">T-{{ pad(sel.tokenNumber) }} • {{ sel.formattedTime }}</div>
            <div class="aegis-muted" style="font-size:11.5px">{{ activeDoctor()?.name }}</div>
          </div>
          <button
            type="button"
            class="aegis-btn aegis-btn-primary"
            [disabled]="!canConfirm() || booking()"
            (click)="confirmBooking()"
          >
            {{ booking() ? 'Booking...' : 'Confirm' }}
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .selector-card {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;
    }
    .field-hint {
      font-size: 11.5px;
      color: var(--text-muted);
    }
    .full-banner {
      border-radius: 14px;
      border: 1px solid var(--st-checkedin-border);
      background: var(--st-checkedin-bg);
      padding: 1.15rem 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .full-banner-head {
      display: flex;
      gap: 0.7rem;
      color: var(--st-checkedin-text);
    }
    .full-banner-head h3 {
      font-size: 15px;
      color: var(--st-checkedin-text);
    }
    .full-banner-head p {
      font-size: 12.5px;
      opacity: 0.9;
    }
    .alt-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 0.7rem;
    }
    .alt-card {
      text-align: left;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-surface);
      padding: 0.75rem 0.95rem;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      transition: border-color 120ms ease;
    }
    .alt-card:hover {
      border-color: var(--brand-shield);
    }
    .alt-title {
      font-weight: 700;
      font-size: 13px;
      color: var(--primary-soft-text);
    }
    .alt-sub {
      font-size: 11.5px;
      color: var(--text-secondary);
    }
    .booking-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 330px;
      gap: 1.25rem;
      align-items: start;
    }
    .token-panel {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .token-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .token-head h2,
    .summary-card h2 {
      font-size: 16px;
      font-weight: 700;
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .session-group {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .session-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
      font-weight: 600;
    }
    .token-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 0.65rem;
    }
    .token-tile {
      min-height: 64px;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      padding: 0.6rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.15rem;
      cursor: pointer;
      transition: transform 100ms ease, border-color 120ms ease, background-color 120ms ease;
    }
    .token-tile.is-available {
      background: var(--st-available-bg);
      border-color: var(--st-available-border);
      color: var(--st-available-text);
    }
    .token-tile.is-available:hover {
      border-color: var(--brand-shield);
      transform: translateY(-1px);
    }
    .token-tile.is-selected {
      background: var(--st-selected-bg);
      border-color: var(--st-selected-border);
      color: var(--st-selected-text);
    }
    .token-tile.is-booked {
      background: var(--bg-surface-subtle);
      border-style: dashed;
      border-color: var(--border-strong);
      color: var(--text-muted);
      cursor: not-allowed;
      opacity: 0.7;
    }
    .token-num {
      font-size: 13.5px;
      font-weight: 700;
    }
    .token-time {
      font-size: 11.5px;
    }
    .break-divider {
      border-radius: 10px;
      border: 1px dashed var(--st-break-border);
      background: var(--st-break-bg);
      color: var(--st-break-text);
      padding: 0.65rem 0.95rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 12.5px;
      font-weight: 600;
    }
    .summary-card {
      position: sticky;
      top: 86px;
      display: flex;
      flex-direction: column;
      gap: 1.1rem;
    }
    .selected-ticket {
      border-radius: 12px;
      border: 1px solid var(--primary-soft-border);
      background: var(--primary-soft);
      padding: 0.95rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .ticket-eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: var(--primary-soft-text);
    }
    .ticket-num {
      font-size: 22px;
      font-weight: 700;
      color: var(--text-primary);
    }
    .ticket-time {
      font-size: 13px;
      font-weight: 700;
    }
    .ticket-int {
      font-size: 11px;
      color: var(--text-secondary);
    }
    .empty-ticket {
      border-radius: 12px;
      border: 1px dashed var(--border-strong);
      background: var(--bg-canvas);
      padding: 1.25rem;
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      font-size: 12.5px;
      color: var(--text-secondary);
    }
    .summary-rows {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      font-size: 13px;
    }
    .srow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .confirm-btn {
      width: 100%;
      min-height: 44px;
    }
    .mobile-sticky-bar {
      display: none;
    }
    @media (max-width: 1023px) {
      .booking-grid {
        grid-template-columns: 1fr;
        padding-bottom: 5rem;
      }
      .token-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .summary-card {
        position: static;
      }
      .mobile-sticky-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        background: var(--bg-surface);
        border-top: 1px solid var(--border-subtle);
        padding: 0.75rem 1rem;
        z-index: 25;
        box-shadow: 0 -8px 24px rgba(0, 0, 0, 0.12);
      }
    }
  `,
})
export class BookComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);

  readonly doctorId = input<string>();

  readonly doctors = signal<Doctor[]>([]);
  readonly patients = signal<Patient[]>([]);
  readonly doctorOptions = computed(() =>
    this.doctors().map((d) => ({
      label: `${d.name} • ${d.specialty}`,
      value: d.id,
    })),
  );
  readonly patientOptions = computed(() => [
    { label: 'Select patient...', value: '' },
    ...this.patients().map((p) => ({
      label: `${p.fullName} • ${p.mrn}`,
      value: p.id,
    })),
  ]);
  readonly slotData = signal<DoctorSlotsResponse | null>(null);
  readonly loadingSlots = signal(false);
  readonly booking = signal(false);
  readonly error = signal('');
  readonly selectedToken = signal<number | null>(null);
  readonly minDate = computed(() =>
    todayInTimezone(this.auth.clinicSettings().clinicTimezone),
  );
  readonly minDateObj = computed(() => parseIsoDate(this.minDate()) ?? new Date());
  readonly maxDateObj = computed(() => {
    const start = this.minDateObj();
    const days = Math.max(1, this.auth.clinicSettings().maxAdvanceBookingDays || 30);
    return new Date(start.getFullYear(), start.getMonth(), start.getDate() + days);
  });

  selectedDoctorId = '';
  selectedDate = '';
  selectedDateObj: Date | null = null;
  selectedPatientId = '';
  notes = '';

  readonly activeDoctor = computed(
    () => this.doctors().find((d) => d.id === this.selectedDoctorId) ?? null,
  );
  readonly morningSlots = computed(() =>
    (this.slotData()?.slots ?? []).filter((s) => s.period === 'MORNING'),
  );
  readonly afternoonSlots = computed(() =>
    (this.slotData()?.slots ?? []).filter((s) => s.period === 'AFTERNOON'),
  );
  readonly selectedSlotObj = computed(() =>
    (this.slotData()?.slots ?? []).find((s) => s.tokenNumber === this.selectedToken()) ?? null,
  );
  readonly activePatientLabel = computed(() => {
    const p = this.patients().find((x) => x.id === this.selectedPatientId);
    return p ? `${p.fullName} (${p.mrn})` : 'Not selected';
  });
  readonly canConfirm = computed(() => {
    if (!this.selectedSlotObj()) return false;
    if (this.auth.isStaffOrAdmin() && !this.selectedPatientId) return false;
    return true;
  });

  async ngOnInit(): Promise<void> {
    this.selectedDate = this.minDate();
    this.selectedDateObj = parseIsoDate(this.selectedDate);
    try {
      const [docsRes, patsRes] = await Promise.all([
        this.api.get<{ items: Doctor[] }>('/doctors', { activeOnly: true }),
        this.auth.isStaffOrAdmin()
          ? this.api.get<PagedResponse<Patient>>('/patients', { page: 1, pageSize: 100 })
          : Promise.resolve({ items: [] as Patient[], total: 0, page: 1, pageSize: 100 }),
      ]);
      this.doctors.set(docsRes.items);
      this.patients.set(patsRes.items);
      if (this.auth.isStaffOrAdmin() && patsRes.items[0]) {
        this.selectedPatientId = patsRes.items[0].id;
      }
      const preferred =
        this.doctorId() && docsRes.items.some((d) => d.id === this.doctorId())
          ? this.doctorId()!
          : (docsRes.items[0]?.id ?? '');
      this.selectedDoctorId = preferred;
      if (preferred) await this.loadSlots();
    } catch (err) {
      this.error.set(extractApiError(err, 'Failed to load booking options.'));
    }
  }

  pad(n: number): string {
    return String(n).padStart(3, '0');
  }

  formatDate(iso: string): string {
    return formatReadableDate(iso);
  }

  async loadSlots(): Promise<void> {
    if (!this.selectedDoctorId || !this.selectedDate) return;
    this.loadingSlots.set(true);
    this.selectedToken.set(null);
    this.error.set('');
    try {
      const data = await this.api.get<DoctorSlotsResponse>(
        `/doctors/${this.selectedDoctorId}/slots`,
        { date: this.selectedDate },
      );
      this.slotData.set(data);
    } catch (err) {
      this.slotData.set(null);
      this.error.set(extractApiError(err, 'Could not fetch available slots.'));
    } finally {
      this.loadingSlots.set(false);
    }
  }

  selectSlot(slot: SlotItem): void {
    if (!slot.selectable) return;
    this.selectedToken.set(slot.tokenNumber);
  }

  onDateChange(value: Date | null): void {
    const iso = toIsoDate(value);
    if (!iso) return;
    this.selectedDate = iso;
    void this.loadSlots();
  }

  applyAlternative(alt: SlotAlternative): void {
    this.selectedDoctorId = alt.doctorId;
    this.selectedDate = alt.date;
    this.selectedDateObj = parseIsoDate(alt.date);
    void this.loadSlots();
  }

  async confirmBooking(): Promise<void> {
    const sel = this.selectedSlotObj();
    if (!sel) return;
    this.booking.set(true);
    this.error.set('');
    try {
      const created = await this.api.post<{ tokenLabel: string; formattedTime: string }>(
        '/appointments',
        {
          doctorId: this.selectedDoctorId,
          patientId: this.auth.isStaffOrAdmin() ? this.selectedPatientId : undefined,
          appointmentDate: this.selectedDate,
          tokenNumber: sel.tokenNumber,
          notes: this.notes.trim() || undefined,
        },
      );
      this.toast.add({
        severity: 'success',
        summary: 'Token Confirmed',
        detail: `${created.tokenLabel} • ${created.formattedTime} booked successfully.`,
      });
      this.notes = '';
      if (this.auth.userRole() === 'patient') {
        await this.router.navigate(['/my-appointments']);
      } else {
        await this.loadSlots();
      }
    } catch (err) {
      this.error.set(extractApiError(err, 'Booking failed. Please try another slot.'));
      await this.loadSlots();
    } finally {
      this.booking.set(false);
    }
  }
}
