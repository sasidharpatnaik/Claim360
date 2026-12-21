import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { LoginComponent } from './login';

describe('LoginComponent', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  it('renders username and password fields', async () => {
    const fixture = TestBed.createComponent(LoginComponent);
    await fixture.whenStable();
    const inputs = fixture.nativeElement.querySelectorAll('input');

    expect(Array.from(inputs, (input: HTMLInputElement) => [input.id, input.type])).toEqual([
      ['username', 'text'],
      ['password', 'password']
    ]);
  });

  it('requires both fields and shows field-level messages on submit', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;

    component.onSubmit();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.loginForm.invalid).toBe(true);
    expect(compiled.querySelector('#username-error')?.textContent).toContain('Enter your username');
    expect(compiled.querySelector('#password-error')?.textContent).toContain('Enter your password');
  });

  it('authenticates and redirects the user to the dashboard for their role', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    const router = TestBed.inject(Router);
    const httpTesting = TestBed.inject(HttpTestingController);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    component.loginForm.setValue({ username: 'alexm', password: 'secure-pass' });

    component.onSubmit();

    const request = httpTesting.expectOne('http://localhost:8081/auth/token');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: 'alexm', password: 'secure-pass' });
    request.flush({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: 900,
      roles: ['claims_staff']
    });

    expect(navigate).toHaveBeenCalledWith('/staff/dashboard');
    expect(component.errorMessage).toBe('');
    httpTesting.verify();
  });

  it('shows an error when the credentials are rejected', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    const component = fixture.componentInstance;
    const httpTesting = TestBed.inject(HttpTestingController);
    component.loginForm.setValue({ username: 'alexm', password: 'wrong-password' });

    component.onSubmit();
    httpTesting.expectOne('http://localhost:8081/auth/token').flush(
      { error: 'invalid_credentials' },
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(component.errorMessage).toBe('The username or password is incorrect.');
    httpTesting.verify();
  });
});
