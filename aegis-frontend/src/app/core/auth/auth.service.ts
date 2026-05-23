import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  AuthSessionResponse,
  AuthUser,
  CurrentUserResponse,
  LoginCredentials,
} from './auth.models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private static readonly storageKey = 'aegis.access-token';

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly accessTokenState = signal<string | null>(this.readStoredToken());
  private readonly currentUserState = signal<AuthUser | null>(null);
  private readonly initializedState = signal(false);

  readonly accessToken = computed(() => this.accessTokenState());
  readonly currentUser = this.currentUserState.asReadonly();
  readonly initialized = this.initializedState.asReadonly();
  readonly isAuthenticated = computed(
    () => this.accessTokenState() !== null && this.currentUserState() !== null,
  );

  async initialize(): Promise<void> {
    if (!this.accessTokenState()) {
      this.initializedState.set(true);
      return;
    }

    try {
      const response = await firstValueFrom(
        this.http.get<CurrentUserResponse>('/api/me'),
      );

      this.currentUserState.set(response.user);
    } catch {
      this.clearSession();
    } finally {
      this.initializedState.set(true);
    }
  }

  login(credentials: LoginCredentials) {
    return this.http.post<AuthSessionResponse>('/api/login', credentials);
  }

  applySession(session: AuthSessionResponse): void {
    localStorage.setItem(AuthService.storageKey, session.accessToken);
    this.accessTokenState.set(session.accessToken);
    this.currentUserState.set(session.user);
  }

  logout(redirectToLogin = false): void {
    this.clearSession();

    if (redirectToLogin) {
      void this.router.navigate(['/login']);
    }
  }

  private clearSession(): void {
    localStorage.removeItem(AuthService.storageKey);
    this.accessTokenState.set(null);
    this.currentUserState.set(null);
  }

  private readStoredToken(): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    return localStorage.getItem(AuthService.storageKey);
  }
}
