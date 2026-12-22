import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export type ClaimStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ADDITIONAL_INFO_REQUIRED'
  | 'APPROVED'
  | 'REJECTED'
  | 'SETTLED'
  | 'CLOSED';

export type UserAccountRole = 'claimants' | 'claims_staff' | 'NORMAL';
export type RoleEditValue = 'CLAIMANT' | 'STAFF' | 'NORMAL';

export interface ClaimStatusSummary {
  status: ClaimStatus;
  count: number;
}

export interface AdminUserSummary {
  userId: number;
  username: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: UserAccountRole;
  status: string;
}

export interface RoleChangeResponse {
  userId: number;
  username: string;
  email: string;
  role: UserAccountRole;
}

export interface DashboardSummary {
  totalClaims: number;
  totalClaimants: number;
  totalStaff: number;
  totalNormalUsers: number;
  claimsByStatus: ClaimStatusSummary[];
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  getSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${environment.apiBaseUrl}/admin/dashboard/summary`);
  }

  getUsersByRole(role: UserAccountRole): Observable<AdminUserSummary[]> {
    return this.http.get<AdminUserSummary[]>(
      `${environment.apiBaseUrl}/admin/users?role=${encodeURIComponent(role)}`
    );
  }

  changeUserRole(userId: number, role: RoleEditValue): Observable<RoleChangeResponse> {
    return this.http.put<RoleChangeResponse>(
      `${environment.apiBaseUrl}/admin/users/${userId}/role`,
      { role }
    );
  }
}
