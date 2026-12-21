import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { RegistrationService } from './services/registration.service';
import { NotificationService } from './services/notification.service';

const passwordsMatch: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;

  return password && confirmPassword && password !== confirmPassword
    ? { passwordMismatch: true }
    : null;
};

const maxPasswordBytes: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const password = control.value;
  return typeof password === 'string' && new TextEncoder().encode(password).length > 72
    ? { maxPasswordBytes: true }
    : null;
};

@Component({
  selector: 'app-registration',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './registration.html',
  styleUrl: './registration.scss'
})
export class RegistrationComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly registrationService = inject(RegistrationService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);
  readonly registrationForm = this.formBuilder.group(
    {
      firstName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
      lastName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.pattern(/\S/), Validators.email, Validators.maxLength(255)]],
      username: ['', [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.minLength(3),
        Validators.maxLength(100)
      ]],
      password: ['', [
        Validators.required,
        Validators.pattern(/\S/),
        Validators.minLength(8),
        maxPasswordBytes
      ]],
      confirmPassword: ['', Validators.required]
    },
    { validators: passwordsMatch }
  );
  isSubmitting = false;
  errorMessage = '';

  onSubmit(): void {
    this.registrationForm.markAllAsTouched();
    this.errorMessage = '';

    if (this.registrationForm.invalid || this.isSubmitting) {
      return;
    }

    const { firstName, lastName, email, username, password } = this.registrationForm.getRawValue();
    this.isSubmitting = true;
    this.registrationService.register({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      username: username.trim(),
      password
    }).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.notificationService.show('Your account was created successfully.');
        void this.router.navigateByUrl('/');
      },
      error: (error: unknown) => {
        this.isSubmitting = false;
        this.errorMessage = this.getErrorMessage(error);
      }
    });
  }

  private getErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'We could not create your account. Please try again.';
    }

    const responseCode = this.getResponseErrorCode(error.error);
    if (error.status === 409 || responseCode === 'username_or_email_already_exists') {
      return 'That username or email address is already in use.';
    }
    if (error.status === 0) {
      return 'Could not reach the registration service. Please try again in a moment.';
    }
    if (error.status === 400 || responseCode === 'invalid_request') {
      return 'The registration details were not accepted. Please review them and try again.';
    }
    return `Registration failed (HTTP ${error.status}). Please try again.`;
  }

  private getResponseErrorCode(body: unknown): string | undefined {
    if (typeof body !== 'object' || body === null || !('error' in body)) {
      return undefined;
    }
    return typeof body.error === 'string' ? body.error : undefined;
  }
}
