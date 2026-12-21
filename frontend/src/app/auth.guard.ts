import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, UserRole } from './services/auth.service';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const requiredRole = route.data['role'] as UserRole | undefined;

  if (!authService.isAuthenticated) {
    return router.createUrlTree(['/login']);
  }

  if (requiredRole && authService.hasRole(requiredRole)) {
    return true;
  }

  return router.parseUrl(authService.getDashboardPath() ?? '/login');
};
