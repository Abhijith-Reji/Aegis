import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type { AuditLogRecord, PagedResponse } from '../../core/models/api.models';
import { formatTimestampInTz, toIsoDate } from '../../core/utils/format';

@Component({
  selector: 'app-audit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select, DatePicker],
  template: `
    <div class="aegis-page">
      <div class="privacy-pill">
        <i class="pi pi-shield" aria-hidden="true"></i>
        <span>Sanitized audit trail — no passwords, tokens, or raw PII logged</span>
      </div>

      <section class="aegis-filter-bar">
        <div class="aegis-field" style="min-width:230px">
          <label class="aegis-field-label" for="audit-action-filter">Action Type</label>
          <p-select
            inputId="audit-action-filter"
            [options]="actionFilterOptions"
            optionLabel="label"
            optionValue="value"
            [(ngModel)]="actionFilter"
            (ngModelChange)="reload(1)"
            [filter]="true"
            filterPlaceholder="Search actions..."
            [checkmark]="true"
            appendTo="body"
            panelStyleClass="aegis-panel-mono"
            styleClass="mono"
          />
        </div>
        <label class="aegis-field" style="flex:1;min-width:220px">
          <span class="aegis-field-label">Search Actor or Summary</span>
          <input class="aegis-input" placeholder="Search actor name or summary..." [(ngModel)]="search" (keyup.enter)="reload(1)" />
        </label>
        <div class="aegis-field" style="min-width:175px">
          <label class="aegis-field-label" for="audit-from-date">From Date</label>
          <p-datepicker
            inputId="audit-from-date"
            [(ngModel)]="fromDateObj"
            (ngModelChange)="reload(1)"
            dateFormat="dd-mm-yy"
            placeholder="Any date"
            [showIcon]="true"
            iconDisplay="input"
            [showClear]="true"
            [showButtonBar]="true"
            appendTo="body"
            styleClass="mono"
          />
        </div>
        <button type="button" class="aegis-btn aegis-btn-secondary" (click)="reset()">Reset</button>
      </section>

      <section class="aegis-card-flush">
        <div class="aegis-table-wrap">
          <table class="aegis-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Actor &amp; Role</th>
                <th>Resource</th>
                <th>Sanitized Summary</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr><td colspan="5" class="aegis-muted" style="text-align:center;padding:2rem">Loading audit trail...</td></tr>
              } @else {
                @for (log of items(); track log.id) {
                  <tr>
                    <td class="mono aegis-muted" style="white-space:nowrap">{{ formatTs(log.createdAt) }}</td>
                    <td>
                      <span class="status-badge mono" [class]="actionBadge(log.action)">
                        {{ log.action }}
                      </span>
                    </td>
                    <td>
                      <div style="font-weight:600">{{ log.actorName || 'System' }}</div>
                      @if (log.actorRole) {
                        <div class="mono aegis-muted" style="font-size:11px">{{ log.actorRole.toUpperCase() }}</div>
                      }
                    </td>
                    <td class="mono" style="font-size:12px;color:var(--primary-soft-text)">
                      {{ log.entityType }}{{ log.entityId ? ' • ' + log.entityId.slice(0, 8) : '' }}
                    </td>
                    <td class="aegis-muted" style="font-size:13px">{{ log.summary }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="5"><div class="aegis-empty">No audit events match the current filter.</div></td></tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="aegis-pagination">
          <span class="tabular-nums">Showing {{ items().length }} of {{ total() }} events • Page {{ page() }}</span>
          <div style="display:inline-flex;gap:0.45rem">
            <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" [disabled]="page() <= 1" (click)="reload(page() - 1)">Previous</button>
            <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" [disabled]="page() * pageSize >= total()" (click)="reload(page() + 1)">Next</button>
          </div>
        </div>
      </section>
    </div>
  `,
  styles: `
    .privacy-pill {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      width: fit-content;
      padding: 0.45rem 0.9rem;
      border-radius: 9999px;
      border: 1px solid var(--st-available-border);
      background: var(--st-available-bg);
      color: var(--st-available-text);
      font-size: 12.5px;
      font-weight: 600;
    }
  `,
})
export class AuditComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  private readonly auth = inject(AuthService);

  readonly actionOptions = [
    'LOGIN',
    'REGISTER',
    'APPOINTMENT_BOOKED',
    'APPOINTMENT_CANCELLED',
    'APPOINTMENT_STATUS_CHANGED',
    'USER_CREATED',
    'USER_UPDATED',
    'USER_STATUS_CHANGED',
    'DOCTOR_CREATED',
    'DOCTOR_UPDATED',
    'SCHEDULE_UPDATED',
    'HOLIDAY_CREATED',
    'HOLIDAY_DELETED',
    'PATIENT_CREATED',
    'PATIENT_UPDATED',
    'SETTINGS_UPDATED',
  ];
  readonly actionFilterOptions = [
    { label: 'All Actions', value: '' },
    ...this.actionOptions.map((a) => ({ label: a, value: a })),
  ];

  readonly items = signal<AuditLogRecord[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 20;
  readonly loading = signal(false);

  actionFilter = '';
  search = '';
  fromDateObj: Date | null = null;

  ngOnInit(): void {
    void this.reload(1);
  }

  formatTs(iso: string): string {
    return formatTimestampInTz(iso, this.auth.clinicSettings().clinicTimezone);
  }

  actionBadge(action: string): string {
    if (action.includes('CANCEL') || action.includes('DELETED')) return 'badge-cancelled';
    if (action.includes('SETTINGS') || action.includes('STATUS')) return 'badge-checked-in';
    if (action.includes('BOOKED')) return 'badge-booked';
    if (action === 'LOGIN' || action === 'REGISTER') return 'badge-available';
    return 'badge-completed';
  }

  reset(): void {
    this.actionFilter = '';
    this.search = '';
    this.fromDateObj = null;
    void this.reload(1);
  }

  async reload(page: number): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.get<PagedResponse<AuditLogRecord>>('/audit-logs', {
        action: this.actionFilter || undefined,
        search: this.search.trim() || undefined,
        fromDate: toIsoDate(this.fromDateObj) || undefined,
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
}
