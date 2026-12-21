import { Component, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  readonly loginForm = this.formBuilder.group({
    username: ['', [Validators.required, Validators.pattern(/\S/)]],
    password: ['', [Validators.required, Validators.pattern(/\S/)]]
  });
  isSubmitting = false;
  errorMessage = '';

  onSubmit(): void {
    this.loginForm.markAllAsTouched();
    this.errorMessage = '';

    if (this.loginForm.invalid || this.isSubmitting) {
      return;
    }

    this.isSubmitting = true;
    this.authService.login(this.loginForm.getRawValue()).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        const dashboardPath = this.authService.getDashboardPath(response.roles);
        if (!dashboardPath) {
          this.authService.logout();
          this.errorMessage = 'Your account does not have a supported dashboard role.';
          return;
        }
        void this.router.navigateByUrl(dashboardPath);
      },
      error: (error: unknown) => {
        this.isSubmitting = false;
        this.errorMessage = this.getErrorMessage(error);
      }
    });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return 'The username or password is incorrect.';
      }
      if (error.status === 0) {
        return 'Could not reach the sign-in service. Please try again.';
      }
      return `Sign-in failed (HTTP ${error.status}). Please try again.`;
    }

    return 'The sign-in response was invalid. Please try again.';
  }
}
