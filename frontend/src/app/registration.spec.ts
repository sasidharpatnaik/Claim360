import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { NotificationService } from './services/notification.service';
import { RegistrationService } from './services/registration.service';
import { RegistrationComponent } from './registration';

describe('RegistrationComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegistrationComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  it('renders all requested registration fields', async () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    await fixture.whenStable();
    const inputs = fixture.nativeElement.querySelectorAll('input');

    expect(Array.from(inputs, (input: HTMLInputElement) => input.id)).toEqual([
      'firstName',
      'lastName',
      'email',
      'username',
      'password',
      'confirmPassword'
    ]);
  });

  it('requires valid details and matching passwords', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;

    expect(component.registrationForm.invalid).toBe(true);

    component.registrationForm.setValue({
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex@example.com',
      username: 'alexm',
      password: 'secure-pass',
      confirmPassword: 'different-pass'
    });

    expect(component.registrationForm.hasError('passwordMismatch')).toBe(true);

    component.registrationForm.controls.confirmPassword.setValue('secure-pass');
    expect(component.registrationForm.valid).toBe(true);
  });

  it('rejects blank required fields, malformed email, and invalid password lengths', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;

    component.registrationForm.setValue({
      firstName: '   ',
      lastName: 'Morgan',
      email: 'not-an-email',
      username: 'ab',
      password: 'short',
      confirmPassword: 'short'
    });

    expect(component.registrationForm.controls.firstName.hasError('pattern')).toBe(true);
    expect(component.registrationForm.controls.email.hasError('email')).toBe(true);
    expect(component.registrationForm.controls.username.hasError('minlength')).toBe(true);
    expect(component.registrationForm.controls.password.hasError('minlength')).toBe(true);

    component.registrationForm.controls.firstName.setValue('Alex');
    component.registrationForm.controls.email.setValue('alex@example.com');
    component.registrationForm.controls.username.setValue('alexm');
    component.registrationForm.controls.password.setValue('secure-pass');
    component.registrationForm.controls.confirmPassword.setValue('secure-pass');
    expect(component.registrationForm.valid).toBe(true);

    component.registrationForm.controls.password.setValue('é'.repeat(37));
    expect(component.registrationForm.controls.password.hasError('maxPasswordBytes')).toBe(true);
  });

  it('shows required-field messages and does not submit an invalid form', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    const httpTesting = TestBed.inject(HttpTestingController);

    component.onSubmit();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#firstName-error')?.textContent).toContain('Enter your first name');
    expect(compiled.querySelector('#lastName-error')?.textContent).toContain('Enter your last name');
    expect(compiled.querySelector('#email-error')?.textContent).toContain('Enter your email');
    expect(compiled.querySelector('#username-error')?.textContent).toContain('Choose a username');
    expect(compiled.querySelector('#password-error')?.textContent).toContain('Create a password');
    expect(compiled.querySelector('#confirmPassword-error')?.textContent).toContain('Confirm your password');
    httpTesting.expectNone('http://localhost:8081/auth/register');
  });

  it('posts the registration fields without confirm password', () => {
    const service = TestBed.inject(RegistrationService);
    const httpTesting = TestBed.inject(HttpTestingController);
    let response: unknown;

    service.register({
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex@example.com',
      username: 'alexm',
      password: 'secure-pass'
    }).subscribe((result) => response = result);

    const request = httpTesting.expectOne('http://localhost:8081/auth/register');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex@example.com',
      username: 'alexm',
      password: 'secure-pass'
    });
    request.flush({ userId: 7, username: 'alexm', email: 'alex@example.com', role: 'NORMAL' });
    expect(response).toEqual({ userId: 7, username: 'alexm', email: 'alex@example.com', role: 'NORMAL' });
    httpTesting.verify();
  });

  it('navigates home and shows a success notification after registration', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    const notification = TestBed.inject(NotificationService);
    const router = TestBed.inject(Router);
    const showNotification = vi.spyOn(notification, 'show');
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const httpTesting = TestBed.inject(HttpTestingController);

    component.registrationForm.setValue({
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex@example.com',
      username: 'alexm',
      password: 'secure-pass',
      confirmPassword: 'secure-pass'
    });
    component.onSubmit();

    const request = httpTesting.expectOne('http://localhost:8081/auth/register');
    request.flush({ userId: 7, username: 'alexm', email: 'alex@example.com', role: 'NORMAL' });

    expect(showNotification).toHaveBeenCalledWith('Your account was created successfully.');
    expect(navigate).toHaveBeenCalledWith('/');
    expect(component.errorMessage).toBe('');
    notification.dismiss();
    httpTesting.verify();
  });

  it('shows a useful error when username or email is already registered', () => {
    const fixture = TestBed.createComponent(RegistrationComponent);
    const component = fixture.componentInstance;
    const httpTesting = TestBed.inject(HttpTestingController);

    component.registrationForm.setValue({
      firstName: 'Alex',
      lastName: 'Morgan',
      email: 'alex@example.com',
      username: 'alexm',
      password: 'secure-pass',
      confirmPassword: 'secure-pass'
    });
    component.onSubmit();
    httpTesting.expectOne('http://localhost:8081/auth/register').flush(
      { error: 'username_or_email_already_exists' },
      { status: 409, statusText: 'Conflict' }
    );

    expect(component.errorMessage).toContain('already in use');
    httpTesting.verify();
  });
});
