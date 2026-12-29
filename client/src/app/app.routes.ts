import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/guards';
import { AppShellComponent } from './core/layout/app-shell.component';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    component: AppShellComponent,
    children: [
      {
        path: 'dashboard',
        data: { title: 'Dashboard' },
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'book',
        data: { title: 'Book Appointment' },
        loadComponent: () =>
          import('./features/booking/book.component').then((m) => m.BookComponent),
      },
      {
        path: 'appointments',
        canActivate: [roleGuard(['admin', 'staff'])],
        data: { title: 'Appointments Management' },
        loadComponent: () =>
          import('./features/appointments/appointments.component').then(
            (m) => m.AppointmentsComponent,
          ),
      },
      {
        path: 'my-appointments',
        canActivate: [roleGuard(['patient'])],
        data: { title: 'My Appointments' },
        loadComponent: () =>
          import('./features/appointments/my-appointments.component').then(
            (m) => m.MyAppointmentsComponent,
          ),
      },
      {
        path: 'doctors',
        canActivate: [roleGuard(['admin', 'staff'])],
        data: { title: 'Doctors Directory' },
        loadComponent: () =>
          import('./features/doctors/doctors.component').then((m) => m.DoctorsComponent),
      },
      {
        path: 'schedules',
        canActivate: [roleGuard(['admin', 'staff'])],
        data: { title: 'Weekly Schedules & Holidays' },
        loadComponent: () =>
          import('./features/schedules/schedules.component').then((m) => m.SchedulesComponent),
      },
      {
        path: 'patients',
        canActivate: [roleGuard(['admin', 'staff'])],
        data: { title: 'Patient Directory' },
        loadComponent: () =>
          import('./features/patients/patients.component').then((m) => m.PatientsComponent),
      },
      {
        path: 'profile',
        canActivate: [roleGuard(['patient'])],
        data: { title: 'Patient Profile' },
        loadComponent: () =>
          import('./features/profile/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'users',
        canActivate: [roleGuard(['admin'])],
        data: { title: 'User Management' },
        loadComponent: () =>
          import('./features/users/users.component').then((m) => m.UsersComponent),
      },
      {
        path: 'audit',
        canActivate: [roleGuard(['admin'])],
        data: { title: 'Audit Log Viewer' },
        loadComponent: () =>
          import('./features/audit/audit.component').then((m) => m.AuditComponent),
      },
      {
        path: 'settings',
        data: { title: 'Clinic Settings' },
        loadComponent: () =>
          import('./features/settings/settings.component').then((m) => m.SettingsComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
