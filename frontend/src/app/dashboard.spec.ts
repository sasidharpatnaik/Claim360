import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard';

describe('DashboardComponent', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    sessionStorage.setItem('claim360.auth', JSON.stringify({
      accessToken: 'admin.jwt.token',
      roles: ['ADMIN'],
      expiresAt: Date.now() + 60_000
    }));
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('renders live totals and pie charts for claims and user roles', async () => {
    const fixture = TestBed.createComponent(DashboardComponent);
    const httpTesting = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const request = httpTesting.expectOne('http://localhost:8081/admin/dashboard/summary');
    expect(request.request.method).toBe('GET');
    request.flush({
      totalClaims: 3,
      totalClaimants: 4,
      totalStaff: 2,
      totalNormalUsers: 8,
      claimsByStatus: [
        { status: 'SUBMITTED', count: 3 },
        { status: 'UNDER_REVIEW', count: 0 },
        { status: 'ADDITIONAL_INFO_REQUIRED', count: 0 },
        { status: 'APPROVED', count: 0 },
        { status: 'REJECTED', count: 0 },
        { status: 'SETTLED', count: 0 },
        { status: 'CLOSED', count: 0 }
      ]
    });
    await fixture.whenStable();
    expect(fixture.componentInstance.summary.totalClaimants).toBe(4);
    fixture.detectChanges();

    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.pie')).toHaveLength(2);
    expect(page.querySelector('.stats')?.textContent).toContain('4');
    expect(page.querySelector('.stats')?.textContent).toContain('8');
    expect(page.querySelector('.legend')?.textContent).toContain('Submitted');
    expect(page.querySelectorAll('.legend')[1]?.textContent).toContain('Claims staff');

    const roleButton = Array.from(page.querySelectorAll<HTMLButtonElement>('.role-link'))
      .find((button) => button.textContent?.includes('Claims staff'));
    expect(roleButton).toBeDefined();
    roleButton?.click();
    const usersRequest = httpTesting.expectOne('http://localhost:8081/admin/users?role=claims_staff');
    expect(usersRequest.request.method).toBe('GET');
    usersRequest.flush([{
      userId: 12,
      username: 'alex',
      email: 'alex@example.com',
      firstName: 'Alex',
      lastName: 'Morgan',
      role: 'claims_staff',
      status: 'ACTIVE'
    }]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(page.querySelector('.user-list')?.textContent).toContain('Alex Morgan');
    expect(page.querySelector('.user-list')?.textContent).toContain('alex@example.com');

    const roleSelect = page.querySelector<HTMLSelectElement>('#role-12');
    expect(roleSelect).not.toBeNull();
    if (!roleSelect) {
      throw new Error('Expected the user role selector to be rendered.');
    }
    roleSelect.value = 'NORMAL';
    roleSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const saveButton = page.querySelector<HTMLButtonElement>('.save-role');
    expect(saveButton?.disabled).toBe(false);
    saveButton?.click();

    const updateRequest = httpTesting.expectOne('http://localhost:8081/admin/users/12/role');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual({ role: 'NORMAL' });
    updateRequest.flush({
      userId: 12,
      username: 'alex',
      email: 'alex@example.com',
      role: 'NORMAL'
    });

    const refreshedSummary = httpTesting.expectOne('http://localhost:8081/admin/dashboard/summary');
    refreshedSummary.flush({
      totalClaims: 3,
      totalClaimants: 4,
      totalStaff: 1,
      totalNormalUsers: 9,
      claimsByStatus: [
        { status: 'SUBMITTED', count: 3 },
        { status: 'UNDER_REVIEW', count: 0 },
        { status: 'ADDITIONAL_INFO_REQUIRED', count: 0 },
        { status: 'APPROVED', count: 0 },
        { status: 'REJECTED', count: 0 },
        { status: 'SETTLED', count: 0 },
        { status: 'CLOSED', count: 0 }
      ]
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(page.querySelector('.stats')?.textContent).toContain('9');
    expect(page.querySelector('.user-list')?.textContent).toContain('No users have this role yet.');
    httpTesting.verify();
  });
});
