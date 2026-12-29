import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AppConfigService } from '../config/app-config.service';
import type { AuthUser, ClinicSettings, LoginResponse, PatientGender } from '../models/api.models';

const TOKEN_KEY = 'aegis-token';

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  dob: string;
  gender: PatientGender;
}

export function extractApiError(err: unknown, fallback = 'Something went wrong.'): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as { error?: { message?: string }; message?: string } | null;
    if (body?.error?.message) return body.error.message;
    if (body?.message) return body.message;
    if (err.status === 0) return 'Cannot reach the server. Check your connection.';
  }
  return err instanceof Error ? err.message : fallback;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(AppConfigService);
  private readonly router = inject(Router);

  readonly user = signal<AuthUser | null>(null);
  readonly token = signal<string | null>(null);
  readonly clinicSettings = signal<ClinicSettings>({
    clinicName: 'Aegis Clinic',
    clinicTimezone: 'Asia/Kolkata',
    maxAdvanceBookingDays: 30,
    defaultConsultationNotice: 'Please arrive 10 minutes before your token time.',
  });
  readonly isAuthenticated = computed(() => Boolean(this.user() && this.token()));
  readonly userRole = computed(() => this.user()?.role ?? null);
  readonly isStaffOrAdmin = computed(() => {
    const r = this.user()?.role;
    return r === 'admin' || r === 'staff';
  });
  readonly isAdmin = computed(() => this.user()?.role === 'admin');

  private readStoredToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  private persistToken(token: string, remember: boolean): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
      if (remember) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        sessionStorage.setItem(TOKEN_KEY, token);
      }
    } catch {}
    this.token.set(token);
  }

  async initialize(): Promise<void> {
    const stored = this.readStoredToken();
    if (!stored) return;
    this.token.set(stored);
    try {
      const res = await firstValueFrom(
        this.http.get<{ user: AuthUser }>(this.config.url('/auth/me')),
      );
      this.user.set(res.user);
      await this.refreshClinicSettings();
    } catch {
      this.clearSession();
    }
  }

  async refreshClinicSettings(): Promise<void> {
    if (!this.token()) return;
    try {
      const settings = await firstValueFrom(
        this.http.get<ClinicSettings>(this.config.url('/settings')),
      );
      this.clinicSettings.set(settings);
    } catch {
      // Keep safe defaults
    }
  }

  async login(email: string, password: string, remember: boolean): Promise<AuthUser> {
    const res = await firstValueFrom(
      this.http.post<LoginResponse>(this.config.url('/auth/login'), { email, password }),
    );
    this.persistToken(res.token, remember);
    this.user.set(res.user);
    await this.refreshClinicSettings();
    return res.user;
  }

  async register(payload: RegisterPayload): Promise<AuthUser> {
    const res = await firstValueFrom(
      this.http.post<LoginResponse>(this.config.url('/auth/register'), payload),
    );
    this.persistToken(res.token, true);
    this.user.set(res.user);
    await this.refreshClinicSettings();
    return res.user;
  }

  clearSession(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {}
    this.token.set(null);
    this.user.set(null);
  }

  logout(): void {
    this.clearSession();
    void this.router.navigate(['/login']);
  }
}
