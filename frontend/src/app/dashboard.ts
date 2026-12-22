import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import {
  AdminUserSummary,
  DashboardService,
  DashboardSummary,
  RoleEditValue,
  UserAccountRole
} from './services/dashboard.service';
import { AuthService } from './services/auth.service';

interface ChartSegment {
  label: string;
  count: number;
  color: string;
}

interface UserRoleSegment extends ChartSegment {
  role: UserAccountRole;
}

const claimStatusLabels: Record<string, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  ADDITIONAL_INFO_REQUIRED: 'Additional info',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SETTLED: 'Settled',
  CLOSED: 'Closed'
};

const claimStatusColors: Record<string, string> = {
  SUBMITTED: '#197c78',
  UNDER_REVIEW: '#4779a8',
  ADDITIONAL_INFO_REQUIRED: '#d39a36',
  APPROVED: '#648b55',
  REJECTED: '#c45b54',
  SETTLED: '#7159a6',
  CLOSED: '#84919c'
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  template: `
    <main class="dashboard">
      <header>
        <a class="brand" href="/">Claim<span>360</span></a>
        <button type="button" (click)="logout()">Log out</button>
      </header>

      @if (role === 'ADMIN') {
        <section class="admin-dashboard">
          <p class="eyebrow">CLAIMS 360 · ADMINISTRATION</p>
          <h1>{{ heading }}</h1>
          <p class="intro">A live overview of claims and account types.</p>

          <p class="message" role="status" [hidden]="!loading">Loading dashboard data…</p>
          <div class="error" role="alert" [hidden]="!errorMessage">
            <p>{{ errorMessage }}</p>
            <button type="button" class="retry" (click)="loadSummary()">Try again</button>
          </div>
          <div class="dashboard-data" [hidden]="loading || !!errorMessage">
            <div class="stats" aria-label="Dashboard totals">
              <article class="stat-card">
                <span>Total claims</span>
                <strong>{{ summary.totalClaims }}</strong>
              </article>
              <article class="stat-card">
                <span>Claimants</span>
                <strong>{{ summary.totalClaimants }}</strong>
              </article>
              <article class="stat-card">
                <span>Claims staff</span>
                <strong>{{ summary.totalStaff }}</strong>
              </article>
              <article class="stat-card">
                <span>Normal users</span>
                <strong>{{ summary.totalNormalUsers }}</strong>
              </article>
            </div>

            <div class="charts">
              <article class="chart-card">
                <div class="chart-heading">
                  <div>
                    <h2>Claims by status</h2>
                    <p>How claims are progressing</p>
                  </div>
                </div>
                <div class="chart-content">
                  <div class="pie" [style.background]="claimsChartBackground"
                    role="img" [attr.aria-label]="'Claims by status. ' + summary.totalClaims + ' total claims.'">
                    <div class="pie-center">
                      <strong>{{ summary.totalClaims }}</strong>
                      <span>claims</span>
                    </div>
                  </div>
                  <ul class="legend">
                    @for (segment of claimsSegments; track segment.label) {
                      <li>
                        <span class="swatch" [style.background]="segment.color"></span>
                        <span>{{ segment.label }}</span>
                        <strong>{{ segment.count }}</strong>
                      </li>
                    }
                  </ul>
                </div>
              </article>

              <article class="chart-card">
                <div class="chart-heading">
                  <div>
                    <h2>Users by role</h2>
                    <p>Registered claimant, staff, and normal accounts</p>
                  </div>
                </div>
                <div class="chart-content">
                  <div class="pie" [style.background]="userRolesChartBackground"
                    role="img" [attr.aria-label]="'Users by role. ' + totalRoleUsers + ' registered users.'">
                    <div class="pie-center">
                      <strong>{{ totalRoleUsers }}</strong>
                      <span>users</span>
                    </div>
                  </div>
                  <ul class="legend">
                    @for (segment of userRoleSegments; track segment.label) {
                      <li>
                        <span class="swatch" [style.background]="segment.color"></span>
                        <button type="button" class="role-link"
                          [attr.aria-pressed]="selectedRole === segment.role"
                          (click)="selectRole(segment.role)">{{ segment.label }}</button>
                        <strong>{{ segment.count }}</strong>
                      </li>
                    }
                  </ul>
                </div>
              </article>
            </div>

            @if (selectedRole) {
              <section class="user-list" aria-live="polite">
                <div class="user-list-heading">
                  <div>
                    <h2>{{ selectedRoleLabel }} users</h2>
                    <p>Accounts assigned to this role</p>
                  </div>
                  <button type="button" class="close-list" (click)="clearSelectedRole()"
                    aria-label="Close user list">×</button>
                </div>
                @if (roleChangeError) {
                  <div class="error role-error" role="alert">{{ roleChangeError }}</div>
                }
                @if (loadingUsers) {
                  <p class="message" role="status">Loading users…</p>
                } @else if (usersErrorMessage) {
                  <div class="error" role="alert">
                    <p>{{ usersErrorMessage }}</p>
                    <button type="button" class="retry" (click)="retrySelectedRole()">Try again</button>
                  </div>
                } @else if (users.length === 0) {
                  <p class="empty-state">No users have this role yet.</p>
                } @else {
                  <div class="user-table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Name</th>
                          <th scope="col">Username</th>
                          <th scope="col">Email</th>
                          <th scope="col">Status</th>
                          <th scope="col">Change role</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (user of users; track user.userId) {
                          <tr>
                            <td>{{ displayName(user) }}</td>
                            <td>{{ user.username }}</td>
                            <td>{{ user.email }}</td>
                            <td><span class="status" [class.inactive]="user.status !== 'ACTIVE'">{{ user.status }}</span></td>
                            <td class="role-actions">
                              <label class="visually-hidden" [attr.for]="'role-' + user.userId">
                                Role for {{ user.username }}
                              </label>
                              <select [id]="'role-' + user.userId"
                                [value]="roleDrafts[user.userId] ?? roleEditValue(user.role)"
                                [disabled]="roleUpdatingId !== null"
                                (change)="onRoleDraftChange(user.userId, $event)">
                                <option value="NORMAL">Normal user</option>
                                <option value="CLAIMANT">Claimant</option>
                                <option value="STAFF">Claims staff</option>
                              </select>
                              <button type="button" class="save-role"
                                [disabled]="!hasRoleChange(user) || roleUpdatingId !== null"
                                (click)="changeUserRole(user)">
                                {{ roleUpdatingId === user.userId ? 'Saving…' : 'Save' }}
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </section>
            }
          </div>
        </section>
      } @else {
        <section class="welcome">
          <p class="eyebrow">CLAIMS 360</p>
          <h1>{{ heading }}</h1>
          <p>You are signed in with the {{ roleLabel }} role.</p>
        </section>
      }
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f7faf9; color: #172f49; }
    .dashboard { max-width: 1080px; margin: 0 auto; padding: 28px 24px 56px; }
    header { display: flex; align-items: center; justify-content: space-between; }
    .brand { color: #172f49; font-size: 21px; font-weight: 750; text-decoration: none; }
    .brand span, .eyebrow { color: #197c78; }
    button { padding: 10px 16px; border: 0; border-radius: 6px; background: #197c78; color: white; cursor: pointer; }
    .admin-dashboard { margin: 64px auto 0; }
    .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; }
    h1 { margin: 10px 0; font-family: Georgia, "Times New Roman", serif; font-size: 36px; font-weight: 500; }
    .intro, .chart-heading p { color: #748292; }
    .stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin: 32px 0 24px; }
    .stat-card, .chart-card { border: 1px solid #e5eceb; border-radius: 12px; background: white; }
    .stat-card { display: grid; gap: 12px; padding: 20px; }
    .stat-card span { color: #748292; font-size: 14px; }
    .stat-card strong { font-size: 30px; font-weight: 650; }
    .charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    .chart-card { padding: 24px; }
    .chart-heading h2 { margin: 0; font-size: 18px; }
    .chart-heading p { margin: 6px 0 0; font-size: 13px; }
    .chart-content { display: flex; align-items: center; justify-content: center; gap: 24px; padding-top: 24px; }
    .pie { display: grid; width: 176px; height: 176px; flex: 0 0 176px; place-items: center; border-radius: 50%; }
    .pie-center { display: grid; width: 112px; height: 112px; align-content: center; justify-items: center; border-radius: 50%; background: white; }
    .pie-center strong { font-size: 27px; }
    .pie-center span { color: #748292; font-size: 12px; }
    .legend { display: grid; flex: 1; gap: 12px; margin: 0; padding: 0; list-style: none; }
    .legend li { display: grid; grid-template-columns: 10px minmax(0, 1fr) auto; align-items: center; gap: 8px; font-size: 12px; }
    .legend li strong { font-variant-numeric: tabular-nums; }
    .swatch { width: 9px; height: 9px; border-radius: 50%; }
    .role-link { padding: 0; border: 0; background: transparent; color: #172f49; text-align: left; text-decoration: underline; text-decoration-color: #aab6bd; text-underline-offset: 3px; cursor: pointer; }
    .role-link:hover, .role-link[aria-pressed="true"] { color: #197c78; text-decoration-color: currentColor; }
    .user-list { margin-top: 24px; padding: 24px; border: 1px solid #e5eceb; border-radius: 12px; background: white; }
    .user-list-heading { display: flex; align-items: flex-start; justify-content: space-between; }
    .user-list-heading h2 { margin: 0; font-size: 18px; }
    .user-list-heading p { margin: 6px 0 0; color: #748292; font-size: 13px; }
    .close-list { padding: 4px 10px; background: #edf3f2; color: #172f49; font-size: 20px; line-height: 1; }
    .user-table-wrap { overflow-x: auto; margin-top: 20px; }
    table { width: 100%; border-collapse: collapse; text-align: left; }
    th, td { padding: 12px 14px; border-bottom: 1px solid #e9eeee; font-size: 13px; white-space: nowrap; }
    th { color: #748292; font-size: 11px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; }
    .status { display: inline-block; padding: 4px 8px; border-radius: 999px; background: #e8f3ee; color: #386c55; font-size: 11px; font-weight: 650; }
    .status.inactive { background: #f8e9e7; color: #963c36; }
    .empty-state { margin: 20px 0 0; color: #748292; }
    .role-actions { display: flex; align-items: center; gap: 8px; }
    .role-actions select { min-width: 130px; padding: 7px 8px; border: 1px solid #d6e0df; border-radius: 6px; background: white; color: #172f49; font: inherit; }
    .save-role { padding: 7px 10px; font-size: 12px; }
    .save-role:disabled { background: #aab6bd; cursor: not-allowed; }
    .role-error { margin-top: 18px; }
    .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .message { margin-top: 30px; color: #748292; }
    .error { margin-top: 30px; padding: 16px 20px; border: 1px solid #e4b5b2; border-radius: 8px; background: #fff8f7; color: #8b312c; }
    .error p { margin: 0 0 12px; }
    .retry { background: #8b312c; }
    .welcome { margin: 18vh auto 0; max-width: 620px; padding: 42px; border: 1px solid #e5eceb; border-radius: 12px; background: white; }
    .welcome > p:last-child { color: #748292; }
    @media (max-width: 760px) {
      .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .charts { grid-template-columns: 1fr; }
    }
    @media (max-width: 480px) {
      .dashboard { padding: 20px 16px 40px; }
      .admin-dashboard { margin-top: 42px; }
      .chart-card { padding: 18px; }
      .chart-content { gap: 16px; }
      .pie { width: 136px; height: 136px; flex-basis: 136px; }
      .pie-center { width: 88px; height: 88px; }
      .legend { gap: 10px; }
    }
  `]
})
export class DashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  readonly role = this.authService.roles[0] ?? 'NORMAL';
  readonly roleLabel = this.role === 'claims_staff'
    ? 'Claims Staff'
    : this.role === 'claimants'
      ? 'Claimant'
      : this.role === 'ADMIN'
        ? 'Admin'
        : 'User';
  readonly heading = `${this.roleLabel} Dashboard`;
  summary: DashboardSummary = {
    totalClaims: 0,
    totalClaimants: 0,
    totalStaff: 0,
    totalNormalUsers: 0,
    claimsByStatus: []
  };
  loading = false;
  errorMessage = '';
  selectedRole: UserAccountRole | null = null;
  users: AdminUserSummary[] = [];
  loadingUsers = false;
  usersErrorMessage = '';
  roleDrafts: Partial<Record<number, RoleEditValue>> = {};
  roleUpdatingId: number | null = null;
  roleChangeError = '';

  ngOnInit(): void {
    if (this.role === 'ADMIN') {
      this.loadSummary();
    }
  }

  get claimsSegments(): ChartSegment[] {
    return this.summary.claimsByStatus.map(({ status, count }) => ({
      label: claimStatusLabels[status] ?? status,
      count,
      color: claimStatusColors[status] ?? '#84919c'
    }));
  }

  get userRoleSegments(): UserRoleSegment[] {
    return [
      { label: 'Claimants', count: this.summary.totalClaimants, color: '#197c78', role: 'claimants' },
      { label: 'Claims staff', count: this.summary.totalStaff, color: '#4779a8', role: 'claims_staff' },
      { label: 'Normal users', count: this.summary.totalNormalUsers, color: '#d39a36', role: 'NORMAL' }
    ];
  }

  get selectedRoleLabel(): string {
    return this.userRoleSegments.find((segment) => segment.role === this.selectedRole)?.label ?? 'User';
  }

  get totalRoleUsers(): number {
    return this.userRoleSegments.reduce((total, segment) => total + segment.count, 0);
  }

  get claimsChartBackground(): string {
    return this.pieGradient(this.claimsSegments);
  }

  get userRolesChartBackground(): string {
    return this.pieGradient(this.userRoleSegments);
  }

  loadSummary(): void {
    this.loading = true;
    this.errorMessage = '';
    this.dashboardService.getSummary().subscribe({
      next: (summary) => {
        this.summary = summary;
        this.loading = false;
        this.changeDetectorRef.markForCheck();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Could not load dashboard data. Check your connection and try again.';
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  selectRole(role: UserAccountRole): void {
    this.selectedRole = role;
    this.loadingUsers = true;
    this.usersErrorMessage = '';
    this.users = [];
    this.dashboardService.getUsersByRole(role).subscribe({
      next: (users) => {
        this.users = users;
        this.loadingUsers = false;
        this.changeDetectorRef.markForCheck();
      },
      error: () => {
        this.loadingUsers = false;
        this.usersErrorMessage = 'Could not load users for this role. Check your connection and try again.';
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  retrySelectedRole(): void {
    if (this.selectedRole) {
      this.selectRole(this.selectedRole);
    }
  }

  clearSelectedRole(): void {
    this.selectedRole = null;
    this.users = [];
    this.usersErrorMessage = '';
  }

  displayName(user: AdminUserSummary): string {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    return name || user.username;
  }

  roleEditValue(role: UserAccountRole): RoleEditValue {
    switch (role) {
      case 'claimants':
        return 'CLAIMANT';
      case 'claims_staff':
        return 'STAFF';
      case 'NORMAL':
        return 'NORMAL';
    }
  }

  hasRoleChange(user: AdminUserSummary): boolean {
    const draft = this.roleDrafts[user.userId];
    return draft !== undefined && draft !== this.roleEditValue(user.role);
  }

  onRoleDraftChange(userId: number, event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) {
      return;
    }

    const value = target.value;
    if (value === 'NORMAL' || value === 'CLAIMANT' || value === 'STAFF') {
      this.roleDrafts[userId] = value;
      this.roleChangeError = '';
    }
  }

  changeUserRole(user: AdminUserSummary): void {
    const role = this.roleDrafts[user.userId];
    if (!role || !this.hasRoleChange(user)) {
      return;
    }

    this.roleUpdatingId = user.userId;
    this.roleChangeError = '';
    this.dashboardService.changeUserRole(user.userId, role).subscribe({
      next: (response) => {
        this.roleUpdatingId = null;
        const updatedRole = response.role;
        if (this.selectedRole !== updatedRole) {
          this.users = this.users.filter((listedUser) => listedUser.userId !== user.userId);
        } else {
          this.users = this.users.map((listedUser) =>
            listedUser.userId === user.userId ? { ...listedUser, role: updatedRole } : listedUser
          );
        }
        delete this.roleDrafts[user.userId];
        this.changeDetectorRef.markForCheck();
        this.loadSummary();
      },
      error: () => {
        this.roleUpdatingId = null;
        this.roleChangeError = 'Could not change this user’s role. Check your connection and try again.';
        this.changeDetectorRef.markForCheck();
      }
    });
  }

  logout(): void {
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }

  private pieGradient(segments: ChartSegment[]): string {
    const total = segments.reduce((sum, segment) => sum + segment.count, 0);
    if (total === 0) {
      return 'conic-gradient(#e8edf1 0 100%)';
    }

    let offset = 0;
    const stops = segments
      .filter((segment) => segment.count > 0)
      .map((segment) => {
        const start = offset;
        offset += (segment.count / total) * 100;
        return `${segment.color} ${start.toFixed(2)}% ${offset.toFixed(2)}%`;
      });
    return `conic-gradient(${stops.join(', ')})`;
  }
}
