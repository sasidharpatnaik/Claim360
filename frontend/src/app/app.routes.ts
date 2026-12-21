import { Routes } from '@angular/router';
import { HomeComponent } from './home';
import { LoginComponent } from './login';
import { RegistrationComponent } from './registration';
import { DashboardComponent } from './dashboard';
import { roleGuard } from './auth.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Claim360 | Claims support, made clear' },
  { path: 'login', component: LoginComponent, title: 'Log in | Claim360' },
  { path: 'register', component: RegistrationComponent, title: 'Create your account | Claim360' },
  { path: 'admin/dashboard', component: DashboardComponent, canActivate: [roleGuard], data: { role: 'ADMIN' } },
  { path: 'staff/dashboard', component: DashboardComponent, canActivate: [roleGuard], data: { role: 'claims_staff' } },
  { path: 'claimant/dashboard', component: DashboardComponent, canActivate: [roleGuard], data: { role: 'claimants' } },
  { path: 'user/dashboard', component: DashboardComponent, canActivate: [roleGuard], data: { role: 'NORMAL' } },
  { path: '**', redirectTo: '' }
];
