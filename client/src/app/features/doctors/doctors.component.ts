import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { extractApiError } from '../../core/auth/auth.service';
import type { Doctor } from '../../core/models/api.models';

@Component({
  selector: 'app-doctors',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DialogModule, RouterLink],
  template: `
    <div class="aegis-page">
      <div class="aegis-toolbar">
        <div class="filters-inline">
          <input
            class="aegis-input search-input"
            type="search"
            placeholder="Search doctors by name or specialty..."
            [(ngModel)]="search"
            (keyup.enter)="reload()"
          />
          <button type="button" class="aegis-btn aegis-btn-secondary" (click)="reload()">
            <i class="pi pi-search" aria-hidden="true"></i>
            <span>Search</span>
          </button>
        </div>

        <button type="button" class="aegis-btn aegis-btn-primary" (click)="openCreate()">
          <i class="pi pi-plus" aria-hidden="true"></i>
          <span>Add Doctor</span>
        </button>
      </div>

      @if (error()) {
        <div class="aegis-alert aegis-alert-error">{{ error() }}</div>
      }

      <section class="aegis-card-flush">
        <div class="aegis-table-wrap">
          <table class="aegis-table doctors-table">
            <thead>
              <tr>
                <th>Clinician</th>
                <th>Specialty</th>
                <th>Room</th>
                <th>Interval</th>
                <th>Max</th>
                <th>Fee</th>
                <th>Status</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr><td colspan="8" class="aegis-muted" style="text-align:center;padding:2rem">Loading doctors...</td></tr>
              } @else {
                @for (doc of items(); track doc.id) {
                  <tr>
                    <td>
                      <div style="font-weight: 600">{{ doc.name }}</div>
                      @if (doc.qualifications) {
                        <div class="aegis-muted" style="font-size: 11.5px">{{ doc.qualifications }}</div>
                      }
                    </td>
                    <td>{{ doc.specialty }}</td>
                    <td class="mono">{{ doc.roomNumber || '—' }}</td>
                    <td class="mono" style="white-space:nowrap">{{ doc.intervalMinutes }} min</td>
                    <td class="mono" style="white-space:nowrap">{{ doc.maxTokensPerSession }}/d</td>
                    <td class="mono" style="white-space:nowrap">₹{{ doc.consultationFee }}</td>
                    <td>
                      <span class="status-badge" [class]="doc.isActive ? 'badge-available' : 'badge-break'">
                        {{ doc.isActive ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td style="text-align:right">
                      <div class="row-actions">
                        <a
                          [routerLink]="['/schedules']"
                          [queryParams]="{ doctorId: doc.id }"
                          class="aegis-btn aegis-btn-secondary aegis-btn-sm"
                        >
                          Schedule
                        </a>
                        <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" (click)="openEdit(doc)">
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="8">
                      <div class="aegis-empty">
                        <i class="pi pi-user-plus" style="font-size: 1.5rem"></i>
                        <span>No doctors registered yet. Add your first clinician to start scheduling.</span>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <p-dialog
      [(visible)]="dialogVisible"
      [modal]="true"
      [draggable]="false"
      [header]="editingId() ? 'Edit Doctor Profile' : 'Add Doctor Profile'"
      [style]="{ width: '520px', maxWidth: '94vw' }"
    >
      <form class="dialog-form" (ngSubmit)="save()">
        <label class="aegis-field">
          <span class="aegis-field-label">Full Name</span>
          <input class="aegis-input" name="name" [(ngModel)]="form.name" placeholder="Dr. Kavita Rao" required />
        </label>

        <div class="two-col">
          <label class="aegis-field">
            <span class="aegis-field-label">Specialty</span>
            <input class="aegis-input" name="specialty" [(ngModel)]="form.specialty" placeholder="Cardiology" required />
          </label>
          <label class="aegis-field">
            <span class="aegis-field-label">Qualifications</span>
            <input class="aegis-input" name="qualifications" [(ngModel)]="form.qualifications" placeholder="MBBS, MD" />
          </label>
        </div>

        <div class="two-col">
          <label class="aegis-field">
            <span class="aegis-field-label">Room Number</span>
            <input class="aegis-input" name="roomNumber" [(ngModel)]="form.roomNumber" placeholder="Room 204" />
          </label>
          <label class="aegis-field">
            <span class="aegis-field-label">Consultation Fee (₹)</span>
            <input class="aegis-input tabular-nums" type="number" min="0" name="fee" [(ngModel)]="form.consultationFee" />
          </label>
        </div>

        <div class="two-col">
          <label class="aegis-field">
            <span class="aegis-field-label">Consultation Interval (min)</span>
            <input class="aegis-input tabular-nums" type="number" min="5" max="180" name="interval" [(ngModel)]="form.intervalMinutes" required />
          </label>
          <label class="aegis-field">
            <span class="aegis-field-label">Max Tokens per Session</span>
            <input class="aegis-input tabular-nums" type="number" min="1" max="200" name="maxTokens" [(ngModel)]="form.maxTokensPerSession" required />
          </label>
        </div>

        <label class="active-toggle">
          <div>
            <div style="font-weight:600;font-size:13px">Active Status</div>
            <div class="aegis-muted" style="font-size:12px">Visible in booking flow &amp; slot generation</div>
          </div>
          <input type="checkbox" name="isActive" [(ngModel)]="form.isActive" style="width:18px;height:18px;accent-color:var(--primary)" />
        </label>

        <div class="dialog-actions">
          <button type="button" class="aegis-btn aegis-btn-secondary" (click)="dialogVisible = false">Cancel</button>
          <button type="submit" class="aegis-btn aegis-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save Doctor' }}
          </button>
        </div>
      </form>
    </p-dialog>
  `,
  styles: `
    .filters-inline {
      display: flex;
      gap: 0.6rem;
      flex-wrap: wrap;
    }
    .search-input {
      width: 280px;
      max-width: 100%;
    }
    .doctors-table th,
    .doctors-table td {
      padding-left: 0.7rem;
      padding-right: 0.7rem;
    }
    .row-actions {
      display: inline-flex;
      gap: 0.45rem;
    }
    .dialog-form {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }
    .two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }
    .active-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.75rem 0.9rem;
      border-radius: 10px;
      border: 1px solid var(--border-subtle);
      background: var(--bg-canvas);
      cursor: pointer;
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
      padding-top: 0.5rem;
    }
  `,
})
export class DoctorsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);

  readonly items = signal<Doctor[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly editingId = signal<string | null>(null);

  search = '';
  dialogVisible = false;
  form = this.blankForm();

  ngOnInit(): void {
    void this.reload();
  }

  private blankForm() {
    return {
      name: '',
      specialty: '',
      qualifications: '',
      roomNumber: '',
      consultationFee: 500,
      intervalMinutes: 15,
      maxTokensPerSession: 24,
      isActive: true,
    };
  }

  async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.get<{ items: Doctor[] }>('/doctors', {
        search: this.search.trim() || undefined,
      });
      this.items.set(res.items);
    } catch (err) {
      this.error.set(extractApiError(err, 'Failed to load doctors.'));
    } finally {
      this.loading.set(false);
    }
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form = this.blankForm();
    this.dialogVisible = true;
  }

  openEdit(doc: Doctor): void {
    this.editingId.set(doc.id);
    this.form = {
      name: doc.name,
      specialty: doc.specialty,
      qualifications: doc.qualifications,
      roomNumber: doc.roomNumber,
      consultationFee: doc.consultationFee,
      intervalMinutes: doc.intervalMinutes,
      maxTokensPerSession: doc.maxTokensPerSession,
      isActive: doc.isActive,
    };
    this.dialogVisible = true;
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      const id = this.editingId();
      if (id) {
        await this.api.put(`/doctors/${id}`, this.form);
        this.toast.add({ severity: 'success', summary: 'Updated', detail: 'Doctor profile updated.' });
      } else {
        await this.api.post('/doctors', this.form);
        this.toast.add({ severity: 'success', summary: 'Added', detail: 'New doctor added.' });
      }
      this.dialogVisible = false;
      await this.reload();
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: extractApiError(err) });
    } finally {
      this.saving.set(false);
    }
  }
}
