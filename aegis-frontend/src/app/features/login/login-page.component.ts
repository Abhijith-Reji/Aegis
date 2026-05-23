import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-login-page',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login-page.component.html',
  styleUrl: './login-page.component.scss',
})
export class LoginPageComponent {
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly capabilityCards = [
    {
      body: 'JWT-backed access protects staff, admin, and patient journeys from the first request.',
      title: 'Role-aware entry',
    },
    {
      body: 'Token-aware scheduling reduces overbooking pressure before appointments even begin.',
      title: 'Queue discipline',
    },
    {
      body: 'Angular + Node architecture stays ready for mobile web, desktop packaging, and future modules.',
      title: 'Phase-ready stack',
    },
  ];

  protected readonly previewMetrics = [
    { label: 'Doctors live', value: '12' },
    { label: 'Tokens consumed', value: '68' },
    { label: 'Wait variance', value: '6 min' },
  ];

  protected readonly queueSignals = [
    { doctor: 'Dr. R. Menon', status: '2 tokens left', time: '09:00 - 10:00' },
    { doctor: 'Dr. A. Shah', status: 'Slots full', time: '10:00 - 11:00' },
    { doctor: 'Dr. K. Iqbal', status: '4 tokens left', time: '11:00 - 12:00' },
  ];

  protected readonly loginForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected submit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.errorMessage.set(null);
    this.isSubmitting.set(true);

    this.authService
      .login(this.loginForm.getRawValue())
      .pipe(
        finalize(() => this.isSubmitting.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (session) => {
          this.authService.applySession(session);
          void this.router.navigateByUrl(this.resolveReturnUrl());
        },
        error: (error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
        },
      });
  }

  protected hasError(
    controlName: 'email' | 'password',
    errorCode: string,
  ): boolean {
    const control = this.loginForm.controls[controlName];
    return control.touched && control.hasError(errorCode);
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message;

      if (typeof message === 'string' && message.trim().length > 0) {
        return message;
      }
    }

    return 'Unable to sign in right now. Please verify your credentials and try again.';
  }

  private resolveReturnUrl(): string {
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');

    if (!returnUrl || !returnUrl.startsWith('/') || returnUrl.startsWith('//')) {
      return '/dashboard';
    }

    return returnUrl;
  }
}
