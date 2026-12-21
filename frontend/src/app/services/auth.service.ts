import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export type UserRole = 'ADMIN' | 'claims_staff' | 'claimants' | 'NORMAL';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  roles: UserRole[];
}

interface AuthSession {
  accessToken: string;
  roles: UserRole[];
  expiresAt: number;
}

const SESSION_STORAGE_KEY = 'claim360.auth';

const dashboardPaths: Record<UserRole, string> = {
  ADMIN: '/admin/dashboard',
  claims_staff: '/staff/dashboard',
  claimants: '/claimant/dashboard',
  NORMAL: '/user/dashboard'
};

function isUserRole(role: unknown): role is UserRole {
  return role === 'ADMIN' || role === 'claims_staff' || role === 'claimants' || role === 'NORMAL';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokenUrl = `${environment.apiBaseUrl}/auth/token`;
  private session: AuthSession | null = this.loadSession();

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.tokenUrl, request).pipe(
      map((response) => {
        const roles = Array.isArray(response.roles) ? response.roles.filter(isUserRole) : [];
        if (!response.accessToken || roles.length === 0
            || !Number.isFinite(response.expiresIn) || response.expiresIn <= 0) {
          throw new Error('The authentication response did not include a valid token, role, and expiration.');
        }
        return { ...response, roles };
      }),
      tap((response) => this.saveSession(response))
    );
  }

  get accessToken(): string | null {
    return this.activeSession()?.accessToken ?? null;
  }

  get roles(): readonly UserRole[] {
    return this.activeSession()?.roles ?? [];
  }

  get isAuthenticated(): boolean {
    return this.accessToken !== null;
  }

  hasRole(role: unknown): boolean {
    return isUserRole(role) && this.roles.includes(role);
  }

  getDashboardPath(roles: readonly UserRole[] = this.roles): string | null {
    const rolePriority: readonly UserRole[] = ['ADMIN', 'claims_staff', 'claimants', 'NORMAL'];
    const role = rolePriority.find((candidate) => roles.includes(candidate));
    return role ? dashboardPaths[role] : null;
  }

  logout(): void {
    this.session = null;
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  }

  private saveSession(response: LoginResponse): void {
    this.session = {
      accessToken: response.accessToken,
      roles: response.roles,
      expiresAt: Date.now() + response.expiresIn * 1000
    };
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.session));
  }

  private activeSession(): AuthSession | null {
    if (this.session && this.session.expiresAt <= Date.now()) {
      this.logout();
    }
    return this.session;
  }

  private loadSession(): AuthSession | null {
    const storedSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!storedSession) {
      return null;
    }

    try {
      const parsed: unknown = JSON.parse(storedSession);
      if (typeof parsed !== 'object' || parsed === null || !('accessToken' in parsed)
          || !('roles' in parsed) || !('expiresAt' in parsed)
          || typeof parsed.accessToken !== 'string' || typeof parsed.expiresAt !== 'number'
          || !Array.isArray(parsed.roles)) {
        this.logout();
        return null;
      }

      const roles = parsed.roles.filter(isUserRole);
      if (!parsed.accessToken || roles.length === 0 || parsed.expiresAt <= Date.now()) {
        this.logout();
        return null;
      }

      return { accessToken: parsed.accessToken, roles, expiresAt: parsed.expiresAt };
    } catch {
      this.logout();
      return null;
    }
  }
}
