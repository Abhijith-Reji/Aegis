import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule, CardModule, TableModule, ButtonModule, TagModule],
  template: `
    <div class="dashboard-container">
      <div class="header-section">
        <h1>Overview</h1>
        <p>Welcome back, {{ firstName() }}! Here is what is happening today.</p>
      </div>

      <div class="summary-cards">
        @for (card of summaryCards; track card.label) {
          <p-card [header]="card.label" styleClass="metric-card">
            <div class="metric-value">{{ card.value }}</div>
            <div class="metric-note">{{ card.note }}</div>
          </p-card>
        }
      </div>

      @if (currentUser()?.role === 'admin' || currentUser()?.role === 'staff') {
        <div class="grid-section">
          <p-card header="Today's Queue by Department" styleClass="queue-card">
            <p-table [value]="queueLanes" [tableStyle]="{ 'min-width': '20rem' }">
              <ng-template pTemplate="header">
                <tr>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Tokens Issued</th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-lane>
                <tr>
                  <td>{{ lane.lane }}</td>
                  <td>
                    <p-tag [value]="lane.load" [severity]="lane.load === 'High' ? 'danger' : (lane.load === 'Moderate' ? 'warn' : 'success')"></p-tag>
                  </td>
                  <td>{{ lane.tokens }}</td>
                </tr>
              </ng-template>
            </p-table>
          </p-card>
          
          <p-card header="Quick Actions" styleClass="actions-card">
            <div class="action-buttons">
              <p-button label="Book Appointment" icon="pi pi-calendar-plus" [outlined]="true" (onClick)="goTo('/appointments')"></p-button>
              <p-button label="Manage Doctors" icon="pi pi-user-edit" [outlined]="true" severity="secondary" (onClick)="goTo('/doctors')"></p-button>
              <p-button label="View Patients" icon="pi pi-users" [outlined]="true" severity="info" (onClick)="goTo('/patients')"></p-button>
            </div>
          </p-card>
        </div>
      } @else {
        <div class="grid-section">
          <p-card header="Your Upcoming Appointments" styleClass="queue-card">
            <p-table [value]="patientAppointments" [tableStyle]="{ 'min-width': '20rem' }">
              <ng-template pTemplate="header">
                <tr>
                  <th>Doctor</th>
                  <th>Date</th>
                  <th>Token No.</th>
                  <th>Status</th>
                </tr>
              </ng-template>
              <ng-template pTemplate="body" let-appt>
                <tr>
                  <td>{{ appt.doctorName }}</td>
                  <td>{{ appt.date }}</td>
                  <td>{{ appt.token }}</td>
                  <td><p-tag [value]="appt.status" severity="info"></p-tag></td>
                </tr>
              </ng-template>
              <ng-template pTemplate="emptymessage">
                <tr>
                  <td colspan="4" class="text-center p-4">No upcoming appointments found.</td>
                </tr>
              </ng-template>
            </p-table>
          </p-card>

          <p-card header="Quick Actions" styleClass="actions-card">
            <div class="action-buttons">
              <p-button label="Book New Appointment" icon="pi pi-calendar-plus" [outlined]="true" (onClick)="goTo('/book')"></p-button>
              <p-button label="Update Profile" icon="pi pi-user-edit" [outlined]="true" severity="secondary" (onClick)="goTo('/profile')"></p-button>
            </div>
          </p-card>
        </div>
      }
    </div>
  `,
  styles: [`
    .dashboard-container {
      display: flex;
      flex-direction: column;
      gap: 2rem;
    }
    .header-section h1 { margin-bottom: 0.5rem; color: var(--text-color); }
    .header-section p { color: var(--text-color-secondary); }
    
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 1.5rem;
    }
    ::ng-deep .metric-card .p-card-body { padding: 1.5rem; }
    ::ng-deep .metric-card .p-card-title { font-size: 1.1rem; color: var(--text-color-secondary); font-weight: 500; }
    .metric-value { font-size: 2.5rem; font-weight: 700; color: var(--primary-color); margin: 0.5rem 0; }
    .metric-note { font-size: 0.9rem; color: var(--green-500); }

    .grid-section {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 1.5rem;
    }

    .action-buttons {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    ::ng-deep .action-buttons .p-button { width: 100%; justify-content: flex-start; }

    @media (max-width: 900px) {
      .grid-section { grid-template-columns: 1fr; }
    }
  `]
})
export class DashboardPageComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly currentUser = this.authService.currentUser;
  
  protected readonly firstName = computed(() => {
    const name = this.currentUser()?.name ?? 'Team';
    return name.split(' ')[0];
  });

  protected readonly summaryCards = [
    { label: 'Confirmed Appointments', note: '+9% vs yesterday', value: '84' },
    { label: 'Average Wait Time', note: 'Held under target', value: '18 min' },
    { label: 'System Status', note: 'All systems operational', value: 'Online' },
  ];

  protected readonly queueLanes = [
    { lane: 'General OPD', load: 'Moderate', tokens: '24 / 30' },
    { lane: 'Cardiology', load: 'High', tokens: '18 / 18' },
    { lane: 'Pediatrics', load: 'Steady', tokens: '12 / 20' },
  ];

  protected patientAppointments: any[] = [];

  ngOnInit() {
    if (this.currentUser()?.role === 'patient') {
      // Dummy data for now. We will fetch this from AppointmentService.
      this.patientAppointments = [
        { doctorName: 'Dr. John Doe', date: '2026-05-30', token: 4, status: 'Confirmed' }
      ];
      this.summaryCards[0] = { label: 'Upcoming Appointments', note: 'Next one in 3 days', value: '1' };
      this.summaryCards[1] = { label: 'Past Visits', note: 'Last visit: May 2026', value: '4' };
      this.summaryCards[2] = { label: 'Pending Reports', note: 'All clear', value: '0' };
    }
  }

  protected goTo(path: string) {
    this.router.navigate([path]);
  }
}
