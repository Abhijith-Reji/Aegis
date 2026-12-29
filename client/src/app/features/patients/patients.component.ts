import {
  Component,
  ChangeDetectionStrategy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { extractApiError } from '../../core/auth/auth.service';
import type { PagedResponse, Patient, PatientGender } from '../../core/models/api.models';
import { parseIsoDate, toIsoDate } from '../../core/utils/format';

@Component({
  selector: 'app-patients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DialogModule, Select, DatePicker],
  template: `
    <div class="aegis-page">
      <div class="aegis-toolbar">
        <div class="filters-inline">
          <input
            class="aegis-input search-input"
            type="search"
            placeholder="Search by name, MRN, phone, or email..."
            [(ngModel)]="search"
            (keyup.enter)="reload(1)"
          />
          <div class="filter-select">
            <p-select
              ariaLabel="Filter by blood group"
              [options]="bloodGroupFilterOptions"
              optionLabel="label"
              optionValue="value"
              [(ngModel)]="bloodGroupFilter"
              (ngModelChange)="reload(1)"
              [checkmark]="true"
              appendTo="body"
            />
          </div>
          <button type="button" class="aegis-btn aegis-btn-secondary" (click)="reload(1)">Search</button>
        </div>

        <button type="button" class="aegis-btn aegis-btn-primary" (click)="openCreate()">
          <i class="pi pi-plus" aria-hidden="true"></i>
          <span>Add Patient</span>
        </button>
      </div>

      <section class="aegis-card-flush">
        <div class="aegis-table-wrap">
          <table class="aegis-table">
            <thead>
              <tr>
                <th>MRN</th>
                <th>Full Name</th>
                <th>Phone</th>
                <th>DOB</th>
                <th>Gender</th>
                <th>Blood Group</th>
                <th style="text-align:right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr><td colspan="7" class="aegis-muted" style="text-align:center;padding:2rem">Loading patients...</td></tr>
              } @else {
                @for (p of items(); track p.id) {
                  <tr>
                    <td class="mono" style="font-weight:600;color:var(--primary-soft-text)">{{ p.mrn }}</td>
                    <td style="font-weight:600">{{ p.fullName }}</td>
                    <td class="mono">{{ p.phone }}</td>
                    <td class="mono aegis-muted">{{ p.dob || '—' }}</td>
                    <td class="aegis-muted">{{ p.gender ? p.gender.replace('_', ' ') : '—' }}</td>
                    <td>
                      @if (p.bloodGroup) {
                        <span class="status-badge badge-cancelled mono">{{ p.bloodGroup }}</span>
                      } @else {
                        <span class="aegis-muted">—</span>
                      }
                    </td>
                    <td style="text-align:right">
                      <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" (click)="openEdit(p)">
                        View / Edit
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7"><div class="aegis-empty">No patient records found.</div></td></tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="aegis-pagination">
          <span class="tabular-nums">Showing {{ items().length }} of {{ total() }} patients • Page {{ page() }}</span>
          <div class="row-actions">
            <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" [disabled]="page() <= 1" (click)="reload(page() - 1)">Previous</button>
            <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" [disabled]="page() * pageSize >= total()" (click)="reload(page() + 1)">Next</button>
          </div>
        </div>
      </section>
    </div>

    <p-dialog
      [(visible)]="dialogVisible"
      [modal]="true"
      [draggable]="false"
      [header]="editingId() ? 'Edit Patient Record' : 'Add New Patient'"
      [style]="{ width: '600px', maxWidth: '94vw' }"
    >
      <form class="form-grid" (ngSubmit)="save()">
        <label class="aegis-field span-2">
          <span class="aegis-field-label">Full Name</span>
          <input class="aegis-input" name="fullName" [(ngModel)]="form.fullName" required />
        </label>
        <label class="aegis-field">
          <span class="aegis-field-label">Phone Number</span>
          <input class="aegis-input" name="phone" [(ngModel)]="form.phone" required />
        </label>
        <label class="aegis-field">
          <span class="aegis-field-label">Email</span>
          <input class="aegis-input" type="email" name="email" [(ngModel)]="form.email" />
        </label>
        <div class="aegis-field">
          <label class="aegis-field-label" for="patient-dob">Date of Birth</label>
          <p-datepicker
            inputId="patient-dob"
            name="dob"
            [(ngModel)]="formDob"
            [maxDate]="maxDobDate"
            dateFormat="dd-mm-yy"
            placeholder="dd-mm-yyyy"
            [showIcon]="true"
            iconDisplay="input"
            [showClear]="true"
            appendTo="body"
            styleClass="mono"
          />
        </div>
        <div class="aegis-field">
          <label class="aegis-field-label" for="patient-gender">Gender</label>
          <p-select
            inputId="patient-gender"
            name="gender"
            [options]="genderOptions"
            optionLabel="label"
            optionValue="value"
            [(ngModel)]="form.gender"
            [checkmark]="true"
            appendTo="body"
          />
        </div>
        <div class="aegis-field">
          <label class="aegis-field-label" for="patient-blood-group">Blood Group</label>
          <p-select
            inputId="patient-blood-group"
            name="bloodGroup"
            [options]="bloodGroupOptions"
            optionLabel="label"
            optionValue="value"
            [(ngModel)]="form.bloodGroup"
            [checkmark]="true"
            appendTo="body"
          />
        </div>
        <label class="aegis-field">
          <span class="aegis-field-label">Emergency Contact Name</span>
          <input class="aegis-input" name="emergencyContactName" [(ngModel)]="form.emergencyContactName" />
        </label>
        <label class="aegis-field">
          <span class="aegis-field-label">Emergency Phone</span>
          <input class="aegis-input" name="emergencyContactPhone" [(ngModel)]="form.emergencyContactPhone" />
        </label>
        <label class="aegis-field span-2">
          <span class="aegis-field-label">Residential Address</span>
          <input class="aegis-input" name="address" [(ngModel)]="form.address" />
        </label>
        <label class="aegis-field span-2">
          <span class="aegis-field-label">Medical Notes &amp; Allergies</span>
          <textarea class="aegis-textarea" name="medicalNotes" [(ngModel)]="form.medicalNotes"></textarea>
        </label>

        <div class="span-2 dialog-actions">
          <button type="button" class="aegis-btn aegis-btn-secondary" (click)="dialogVisible = false">Cancel</button>
          <button type="submit" class="aegis-btn aegis-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save Patient' }}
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
    .filter-select {
      width: 170px;
    }
    .row-actions {
      display: inline-flex;
      gap: 0.45rem;
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.85rem;
    }
    .span-2 {
      grid-column: span 2;
    }
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
      padding-top: 0.5rem;
    }
    @media (max-width: 600px) {
      .form-grid {
        grid-template-columns: 1fr;
      }
      .span-2 {
        grid-column: span 1;
      }
    }
  `,
})
export class PatientsComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);

  readonly bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  readonly bloodGroupFilterOptions = [
    { label: 'All Blood Groups', value: '' },
    ...this.bloodGroups.map((bg) => ({ label: bg, value: bg })),
  ];
  readonly bloodGroupOptions = [
    { label: 'Unspecified', value: '' },
    ...this.bloodGroups.map((bg) => ({ label: bg, value: bg })),
  ];
  readonly genderOptions: Array<{ label: string; value: PatientGender | '' }> = [
    { label: 'Unspecified', value: '' },
    { label: 'Female', value: 'female' },
    { label: 'Male', value: 'male' },
    { label: 'Other', value: 'other' },
    { label: 'Prefer not to say', value: 'prefer_not_to_say' },
  ];
  readonly items = signal<Patient[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 15;
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly editingId = signal<string | null>(null);

  search = '';
  bloodGroupFilter = '';
  dialogVisible = false;
  form = this.blankForm();
  formDob: Date | null = null;
  readonly maxDobDate = new Date();

  ngOnInit(): void {
    void this.reload(1);
  }

  private blankForm() {
    return {
      fullName: '',
      phone: '',
      email: '',
      dob: '',
      gender: '' as PatientGender | '',
      bloodGroup: '',
      address: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      medicalNotes: '',
    };
  }

  async reload(page: number): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.get<PagedResponse<Patient>>('/patients', {
        search: this.search.trim() || undefined,
        bloodGroup: this.bloodGroupFilter || undefined,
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

  openCreate(): void {
    this.editingId.set(null);
    this.form = this.blankForm();
    this.formDob = null;
    this.dialogVisible = true;
  }

  openEdit(p: Patient): void {
    this.editingId.set(p.id);
    this.form = {
      fullName: p.fullName,
      phone: p.phone,
      email: p.email ?? '',
      dob: p.dob ?? '',
      gender: p.gender ?? '',
      bloodGroup: p.bloodGroup ?? '',
      address: p.address ?? '',
      emergencyContactName: p.emergencyContactName ?? '',
      emergencyContactPhone: p.emergencyContactPhone ?? '',
      medicalNotes: p.medicalNotes ?? '',
    };
    this.formDob = parseIsoDate(p.dob);
    this.dialogVisible = true;
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      const payload = {
        fullName: this.form.fullName.trim(),
        phone: this.form.phone.trim(),
        email: this.form.email.trim() || null,
        dob: toIsoDate(this.formDob) || null,
        gender: this.form.gender || null,
        bloodGroup: this.form.bloodGroup || null,
        address: this.form.address.trim() || null,
        emergencyContactName: this.form.emergencyContactName.trim() || null,
        emergencyContactPhone: this.form.emergencyContactPhone.trim() || null,
        medicalNotes: this.form.medicalNotes.trim() || null,
      };
      const id = this.editingId();
      if (id) {
        await this.api.put(`/patients/${id}`, payload);
        this.toast.add({ severity: 'success', summary: 'Updated', detail: 'Patient record saved.' });
      } else {
        await this.api.post('/patients', payload);
        this.toast.add({ severity: 'success', summary: 'Created', detail: 'Patient record created.' });
      }
      this.dialogVisible = false;
      await this.reload(this.page());
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: extractApiError(err) });
    } finally {
      this.saving.set(false);
    }
  }
}
