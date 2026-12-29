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
import { extractApiError } from '../../core/auth/auth.service';
import type { Patient, PatientGender } from '../../core/models/api.models';
import { parseIsoDate, toIsoDate } from '../../core/utils/format';

@Component({
  selector: 'app-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Select, DatePicker],
  template: `
    <div class="aegis-page" style="max-width: 920px">
      @if (loading()) {
        <div class="aegis-card aegis-muted" style="text-align:center;padding:2.5rem">Loading profile...</div>
      } @else {
        <form class="profile-stack" (ngSubmit)="save()">
          <section class="aegis-card">
            <div class="section-head">
              <h2>Personal Details</h2>
              @if (mrn()) {
                <span class="status-badge badge-available mono">MRN: {{ mrn() }}</span>
              }
            </div>
            <div class="grid-2">
              <label class="aegis-field">
                <span class="aegis-field-label">Full Name</span>
                <input class="aegis-input" name="fullName" [(ngModel)]="form.fullName" required />
              </label>
              <div class="aegis-field">
                <label class="aegis-field-label" for="profile-dob">Date of Birth</label>
                <p-datepicker
                  inputId="profile-dob"
                  name="dob"
                  [(ngModel)]="dobObj"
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
                <label class="aegis-field-label" for="profile-gender">Gender</label>
                <p-select
                  inputId="profile-gender"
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
                <label class="aegis-field-label" for="profile-blood-group">Blood Group</label>
                <p-select
                  inputId="profile-blood-group"
                  name="bloodGroup"
                  [options]="bloodGroupOptions"
                  optionLabel="label"
                  optionValue="value"
                  [(ngModel)]="form.bloodGroup"
                  [checkmark]="true"
                  appendTo="body"
                />
              </div>
            </div>
          </section>

          <section class="aegis-card">
            <h2 class="section-title">Contact Information</h2>
            <div class="grid-2">
              <label class="aegis-field">
                <span class="aegis-field-label">Phone Number</span>
                <input class="aegis-input mono" name="phone" [(ngModel)]="form.phone" required />
              </label>
              <label class="aegis-field">
                <span class="aegis-field-label">Email Address (Read-only)</span>
                <input class="aegis-input" [value]="email()" disabled />
              </label>
              <label class="aegis-field span-2">
                <span class="aegis-field-label">Residential Address</span>
                <input class="aegis-input" name="address" [(ngModel)]="form.address" placeholder="Street, Area, City, PIN" />
              </label>
            </div>
          </section>

          <section class="aegis-card">
            <h2 class="section-title">Emergency Contact</h2>
            <div class="grid-3">
              <label class="aegis-field">
                <span class="aegis-field-label">Contact Name</span>
                <input class="aegis-input" name="ecName" [(ngModel)]="form.emergencyContactName" />
              </label>
              <label class="aegis-field">
                <span class="aegis-field-label">Relationship</span>
                <input class="aegis-input" name="ecRel" [(ngModel)]="form.emergencyContactRelation" placeholder="Spouse / Parent" />
              </label>
              <label class="aegis-field">
                <span class="aegis-field-label">Emergency Phone</span>
                <input class="aegis-input mono" name="ecPhone" [(ngModel)]="form.emergencyContactPhone" />
              </label>
            </div>
          </section>

          <section class="aegis-card">
            <h2 class="section-title">Medical Notes &amp; Allergies</h2>
            <label class="aegis-field">
              <span class="aegis-field-label">Known allergies, ongoing conditions, or notes for clinicians</span>
              <textarea class="aegis-textarea" name="medicalNotes" [(ngModel)]="form.medicalNotes" placeholder="Optional clinical context..."></textarea>
            </label>
          </section>

          <div class="form-actions">
            <button type="button" class="aegis-btn aegis-btn-secondary" (click)="load()">Reset</button>
            <button type="submit" class="aegis-btn aegis-btn-primary" [disabled]="saving()">
              <i class="pi pi-save" aria-hidden="true"></i>
              <span>{{ saving() ? 'Saving...' : 'Save Changes' }}</span>
            </button>
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .profile-stack {
      display: flex;
      flex-direction: column;
      gap: 1.15rem;
    }
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }
    .section-title {
      font-size: 16px;
      margin-bottom: 1rem;
    }
    .section-head h2 {
      font-size: 16px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.9rem;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.9rem;
    }
    .span-2 {
      grid-column: span 2;
    }
    .form-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.7rem;
    }
    @media (max-width: 767px) {
      .grid-2,
      .grid-3 {
        grid-template-columns: 1fr;
      }
      .span-2 {
        grid-column: span 1;
      }
    }
  `,
})
export class ProfileComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);

  readonly bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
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
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly mrn = signal('');
  readonly email = signal('');
  dobObj: Date | null = null;
  readonly maxDobDate = new Date();

  form = {
    fullName: '',
    phone: '',
    dob: '',
    gender: '' as PatientGender | '',
    bloodGroup: '',
    address: '',
    emergencyContactName: '',
    emergencyContactRelation: '',
    emergencyContactPhone: '',
    medicalNotes: '',
  };

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      const p = await this.api.get<Patient>('/patients/me');
      this.mrn.set(p.mrn);
      this.email.set(p.email ?? '');
      this.dobObj = parseIsoDate(p.dob);
      this.form = {
        fullName: p.fullName,
        phone: p.phone,
        dob: p.dob ?? '',
        gender: p.gender ?? '',
        bloodGroup: p.bloodGroup ?? '',
        address: p.address ?? '',
        emergencyContactName: p.emergencyContactName ?? '',
        emergencyContactRelation: p.emergencyContactRelation ?? '',
        emergencyContactPhone: p.emergencyContactPhone ?? '',
        medicalNotes: p.medicalNotes ?? '',
      };
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Error', detail: extractApiError(err) });
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      await this.api.put('/patients/me', {
        fullName: this.form.fullName.trim(),
        phone: this.form.phone.trim(),
        dob: toIsoDate(this.dobObj) || null,
        gender: this.form.gender || null,
        bloodGroup: this.form.bloodGroup || null,
        address: this.form.address.trim() || null,
        emergencyContactName: this.form.emergencyContactName.trim() || null,
        emergencyContactRelation: this.form.emergencyContactRelation.trim() || null,
        emergencyContactPhone: this.form.emergencyContactPhone.trim() || null,
        medicalNotes: this.form.medicalNotes.trim() || null,
      });
      this.toast.add({ severity: 'success', summary: 'Saved', detail: 'Profile updated successfully.' });
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Save failed', detail: extractApiError(err) });
    } finally {
      this.saving.set(false);
    }
  }
}
