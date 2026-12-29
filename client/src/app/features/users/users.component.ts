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
import { MessageService } from 'primeng/api';
import { ApiClient } from '../../core/services/api-client.service';
import { AuthService, extractApiError } from '../../core/auth/auth.service';
import type {
  AdminUserRecord,
  PagedResponse,
  UserRole,
  UserStatus,
} from '../../core/models/api.models';
import { formatTimestampInTz } from '../../core/utils/format';

@Component({
  selector: 'app-users',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DialogModule, Select],
  template: `
    <div class="aegis-page">
      <div class="aegis-toolbar">
        <div class="filters-inline">
          <input
            class="aegis-input search-input"
            type="search"
            placeholder="Search users by name or email..."
            [(ngModel)]="search"
            (keyup.enter)="reload(1)"
          />
          <div class="role-select">
            <p-select
              ariaLabel="Filter by role"
              [options]="roleFilterOptions"
              optionLabel="label"
              optionValue="value"
              [(ngModel)]="roleFilter"
              (ngModelChange)="reload(1)"
              [checkmark]="true"
              appendTo="body"
            />
          </div>
          <button type="button" class="aegis-btn aegis-btn-secondary" (click)="reload(1)">
            <i class="pi pi-search" aria-hidden="true"></i>
            <span>Filter</span>
          </button>
        </div>

        <button type="button" class="aegis-btn aegis-btn-primary" (click)="openCreate()">
          <i class="pi pi-user-plus" aria-hidden="true"></i>
          <span>Create User</span>
        </button>
      </div>

      @if (error()) {
        <div class="aegis-alert aegis-alert-error">{{ error() }}</div>
      }

      <section class="aegis-card-flush">
        <div class="aegis-table-wrap">
          <table class="aegis-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Account Status</th>
                <th>Last Login</th>
                <th style="text-align: right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr><td colspan="6" class="aegis-muted" style="text-align:center;padding:2rem">Loading users...</td></tr>
              } @else {
                @for (u of items(); track u.id) {
                  <tr>
                    <td style="font-weight: 600">{{ u.name }}</td>
                    <td class="aegis-muted">{{ u.email }}</td>
                    <td>
                      <span
                        class="status-badge mono"
                        [class]="u.role === 'admin' ? 'badge-available' : u.role === 'staff' ? 'badge-checked-in' : 'badge-completed'"
                      >
                        {{ u.role.toUpperCase() }}
                      </span>
                    </td>
                    <td>
                      <span class="status-badge" [class]="u.status === 'active' ? 'badge-available' : 'badge-break'">
                        {{ u.status === 'active' ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td class="aegis-muted tabular-nums">{{ formatTime(u.lastLoginAt) }}</td>
                    <td style="text-align: right">
                      <div class="row-actions">
                        <button type="button" class="aegis-btn aegis-btn-secondary aegis-btn-sm" (click)="openEdit(u)">
                          Edit
                        </button>
                        <button
                          type="button"
                          class="aegis-btn aegis-btn-sm"
                          [class]="u.status === 'active' ? 'aegis-btn-danger-outline' : 'aegis-btn-secondary'"
                          [disabled]="u.id === auth.user()?.id"
                          (click)="toggleStatus(u)"
                        >
                          {{ u.status === 'active' ? 'Deactivate' : 'Activate' }}
                        </button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6">
                      <div class="aegis-empty">
                        <i class="pi pi-users" style="font-size: 1.5rem"></i>
                        <span>No matching user accounts found.</span>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="aegis-pagination">
          <span class="tabular-nums">Showing {{ items().length }} of {{ total() }} users • Page {{ page() }}</span>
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
      [header]="editingId() ? 'Edit User Account' : 'Create User Account'"
      [style]="{ width: '460px', maxWidth: '94vw' }"
    >
      <form class="dialog-form" (ngSubmit)="save()">
        <label class="aegis-field">
          <span class="aegis-field-label">Full Name</span>
          <input class="aegis-input" name="name" [(ngModel)]="formName" required />
        </label>
        @if (!editingId()) {
          <label class="aegis-field">
            <span class="aegis-field-label">Email Address</span>
            <input class="aegis-input" type="email" name="email" [(ngModel)]="formEmail" required />
          </label>
        }
        <div class="two-col">
          <div class="aegis-field">
            <label class="aegis-field-label" for="user-role">Role</label>
            <p-select
              inputId="user-role"
              name="role"
              [options]="roleOptions"
              optionLabel="label"
              optionValue="value"
              [(ngModel)]="formRole"
              [checkmark]="true"
              appendTo="body"
            />
          </div>
          <div class="aegis-field">
            <label class="aegis-field-label" for="user-status">Status</label>
            <p-select
              inputId="user-status"
              name="status"
              [options]="statusOptions"
              optionLabel="label"
              optionValue="value"
              [(ngModel)]="formStatus"
              [checkmark]="true"
              appendTo="body"
            />
          </div>
        </div>
        <label class="aegis-field">
          <span class="aegis-field-label">
            {{ editingId() ? 'New Password (optional)' : 'Initial Password' }}
          </span>
          <input
            class="aegis-input"
            type="password"
            name="password"
            [(ngModel)]="formPassword"
            [required]="!editingId()"
            placeholder="Minimum 8 characters"
          />
        </label>

        <div class="dialog-actions">
          <button type="button" class="aegis-btn aegis-btn-secondary" (click)="dialogVisible = false">Cancel</button>
          <button type="submit" class="aegis-btn aegis-btn-primary" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save User' }}
          </button>
        </div>
      </form>
    </p-dialog>
  `,
  styles: `
    .filters-inline {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
      align-items: center;
    }
    .search-input {
      width: 260px;
      max-width: 100%;
    }
    .role-select {
      width: 150px;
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
    .dialog-actions {
      display: flex;
      justify-content: flex-end;
      gap: 0.6rem;
      padding-top: 0.65rem;
    }
  `,
})
export class UsersComponent implements OnInit {
  private readonly api = inject(ApiClient);
  private readonly toast = inject(MessageService);
  readonly auth = inject(AuthService);

  readonly roleFilterOptions: Array<{ label: string; value: UserRole | '' }> = [
    { label: 'All Roles', value: '' },
    { label: 'Admin', value: 'admin' },
    { label: 'Staff', value: 'staff' },
    { label: 'Patient', value: 'patient' },
  ];
  readonly roleOptions: Array<{ label: string; value: UserRole }> = [
    { label: 'Admin', value: 'admin' },
    { label: 'Staff', value: 'staff' },
    { label: 'Patient', value: 'patient' },
  ];
  readonly statusOptions: Array<{ label: string; value: UserStatus }> = [
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];

  readonly items = signal<AdminUserRecord[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 15;
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly editingId = signal<string | null>(null);

  search = '';
  roleFilter = '';
  dialogVisible = false;

  formName = '';
  formEmail = '';
  formRole: UserRole = 'staff';
  formStatus: UserStatus = 'active';
  formPassword = '';

  ngOnInit(): void {
    void this.reload(1);
  }

  formatTime(iso: string | null): string {
    return formatTimestampInTz(iso, this.auth.clinicSettings().clinicTimezone);
  }

  async reload(page: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await this.api.get<PagedResponse<AdminUserRecord>>('/users', {
        search: this.search.trim() || undefined,
        role: this.roleFilter || undefined,
        page,
        pageSize: this.pageSize,
      });
      this.items.set(res.items);
      this.total.set(res.total);
      this.page.set(res.page);
    } catch (err) {
      this.error.set(extractApiError(err, 'Failed to load users.'));
    } finally {
      this.loading.set(false);
    }
  }

  openCreate(): void {
    this.editingId.set(null);
    this.formName = '';
    this.formEmail = '';
    this.formRole = 'staff';
    this.formStatus = 'active';
    this.formPassword = '';
    this.dialogVisible = true;
  }

  openEdit(u: AdminUserRecord): void {
    this.editingId.set(u.id);
    this.formName = u.name;
    this.formEmail = u.email;
    this.formRole = u.role;
    this.formStatus = u.status;
    this.formPassword = '';
    this.dialogVisible = true;
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      const id = this.editingId();
      if (id) {
        const body: Record<string, unknown> = {
          name: this.formName.trim(),
          role: this.formRole,
          status: this.formStatus,
        };
        if (this.formPassword) body['password'] = this.formPassword;
        await this.api.put(`/users/${id}`, body);
        this.toast.add({ severity: 'success', summary: 'Updated', detail: 'User account updated.' });
      } else {
        await this.api.post('/users', {
          name: this.formName.trim(),
          email: this.formEmail.trim(),
          role: this.formRole,
          status: this.formStatus,
          password: this.formPassword,
        });
        this.toast.add({ severity: 'success', summary: 'Created', detail: 'User account created.' });
      }
      this.dialogVisible = false;
      await this.reload(this.page());
    } catch (err) {
      this.toast.add({
        severity: 'error',
        summary: 'Save failed',
        detail: extractApiError(err),
      });
    } finally {
      this.saving.set(false);
    }
  }

  async toggleStatus(u: AdminUserRecord): Promise<void> {
    const nextStatus: UserStatus = u.status === 'active' ? 'inactive' : 'active';
    try {
      await this.api.put(`/users/${u.id}`, { status: nextStatus });
      this.toast.add({
        severity: 'success',
        summary: 'Status updated',
        detail: `${u.name} is now ${nextStatus}.`,
      });
      await this.reload(this.page());
    } catch (err) {
      this.toast.add({ severity: 'error', summary: 'Error', detail: extractApiError(err) });
    }
  }
}
