import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('AuthService', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.clear();
  });

  it('stores the JWT and roles for the current browser session', () => {
    const service = TestBed.inject(AuthService);
    const httpTesting = TestBed.inject(HttpTestingController);
    let response: unknown;

    service.login({ username: 'claims_staff', password: 'secure-pass' })
      .subscribe((result) => response = result);

    const request = httpTesting.expectOne('http://localhost:8081/auth/token');
    request.flush({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: 900,
      roles: ['claims_staff']
    });

    expect(response).toEqual({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: 900,
      roles: ['claims_staff']
    });
    expect(service.accessToken).toBe('signed.jwt.token');
    expect(service.getDashboardPath()).toBe('/staff/dashboard');
    expect(sessionStorage.getItem('claim360.auth')).toContain('signed.jwt.token');
  });

  it('adds the bearer token to subsequent API requests and clears it on logout', () => {
    const service = TestBed.inject(AuthService);
    const httpTesting = TestBed.inject(HttpTestingController);

    service.login({ username: 'claimant', password: 'secure-pass' }).subscribe();
    httpTesting.expectOne('http://localhost:8081/auth/token').flush({
      accessToken: 'signed.jwt.token',
      tokenType: 'Bearer',
      expiresIn: 900,
      roles: ['claimants']
    });

    TestBed.inject(HttpClient).get(
      'http://localhost:8081/claimant/profile'
    ).subscribe();
    const request = httpTesting.expectOne('http://localhost:8081/claimant/profile');
    expect(request.request.headers.get('Authorization')).toBe('Bearer signed.jwt.token');
    request.flush({ username: 'claimant', role: 'claimants' });

    TestBed.inject(HttpClient).get('https://third-party.example/data').subscribe();
    const externalRequest = httpTesting.expectOne('https://third-party.example/data');
    expect(externalRequest.request.headers.has('Authorization')).toBe(false);
    externalRequest.flush({});

    service.logout();
    expect(service.isAuthenticated).toBe(false);
    expect(sessionStorage.getItem('claim360.auth')).toBeNull();
  });

  it('discards an expired stored session', () => {
    sessionStorage.setItem('claim360.auth', JSON.stringify({
      accessToken: 'expired.jwt.token',
      roles: ['claimants'],
      expiresAt: Date.now() - 1
    }));

    const service = TestBed.inject(AuthService);

    expect(service.isAuthenticated).toBe(false);
    expect(sessionStorage.getItem('claim360.auth')).toBeNull();
  });

  it('routes each supported role to its dashboard', () => {
    const service = TestBed.inject(AuthService);

    expect(service.getDashboardPath(['ADMIN'])).toBe('/admin/dashboard');
    expect(service.getDashboardPath(['claimants'])).toBe('/claimant/dashboard');
    expect(service.getDashboardPath(['NORMAL'])).toBe('/user/dashboard');
    expect(service.getDashboardPath([])).toBeNull();
  });
});
