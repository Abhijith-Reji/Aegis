import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { guestGuard } from './core/auth/guest.guard';

import { AppLayout } from './core/layout/app-layout/app-layout';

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
      import('./features/login/login-page.component').then(
        (module) => module.LoginPageComponent,
      ),
  },
  {
    path: '',
    canActivate: [authGuard],
    component: AppLayout,
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard-page.component').then(
            (module) => module.DashboardPageComponent,
          ),
      },
      {
        path: 'appointments',
        loadComponent: () => import('./features/appointments/appointments').then(m => m.Appointments)
      },
      {
        path: 'book',
        loadComponent: () => import('./features/appointments/appointments').then(m => m.Appointments)
      },
      {
        path: 'my-appointments',
        loadComponent: () => import('./features/appointments/appointments').then(m => m.Appointments)
      },
      {
        path: 'patients',
        loadComponent: () => import('./features/patients/patients').then(m => m.Patients)
      },
      {
        path: 'doctors',
        loadComponent: () => import('./features/doctors/doctors').then(m => m.Doctors)
      },
      {
        path: 'schedules',
        loadComponent: () => import('./features/schedules/schedules').then(m => m.Schedules)
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile').then(m => m.Profile)
      },
      {
        path: 'users',
        loadComponent: () => import('./features/users/users').then(m => m.Users)
      },
      {
        path: 'privilege',
        loadComponent: () => import('./features/privilege/privilege').then(m => m.Privilege)
      },
      {
        path: 'audit',
        loadComponent: () => import('./features/audit/audit').then(m => m.Audit)
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/settings/settings').then(m => m.Settings)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
