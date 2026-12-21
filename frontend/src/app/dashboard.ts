import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  template: `
    <main class="dashboard">
      <header>
        <a class="brand" href="/">Claim<span>360</span></a>
        <button type="button" (click)="logout()">Log out</button>
      </header>
      <section>
        <p class="eyebrow">CLAIMS 360</p>
        <h1>{{ heading }}</h1>
        <p>You are signed in with the {{ roleLabel }} role.</p>
      </section>
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f7faf9; color: #172f49; }
    .dashboard { max-width: 1080px; margin: 0 auto; padding: 28px 24px; }
    header { display: flex; align-items: center; justify-content: space-between; }
    .brand { color: #172f49; font-size: 21px; font-weight: 750; text-decoration: none; }
    .brand span, .eyebrow { color: #197c78; }
    button { padding: 10px 16px; border: 0; border-radius: 6px; background: #197c78; color: white; cursor: pointer; }
    section { margin: 18vh auto 0; max-width: 620px; padding: 42px; border: 1px solid #e5eceb; border-radius: 12px; background: white; }
    .eyebrow { font-size: 11px; font-weight: 700; letter-spacing: 1.4px; }
    h1 { margin: 10px 0; font-family: Georgia, "Times New Roman", serif; font-size: 36px; font-weight: 500; }
    section > p:last-child { color: #748292; }
  `]
})
export class DashboardComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly role = this.authService.roles[0] ?? 'NORMAL';
  readonly roleLabel = this.role === 'claims_staff'
    ? 'Claims Staff'
    : this.role === 'claimants'
      ? 'Claimant'
      : this.role === 'ADMIN'
        ? 'Admin'
        : 'User';
  readonly heading = `${this.roleLabel} Dashboard`;

  logout(): void {
    this.authService.logout();
    void this.router.navigateByUrl('/login');
  }
}
