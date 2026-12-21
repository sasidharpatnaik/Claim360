import { Routes } from '@angular/router';
import { HomeComponent } from './home';
import { RegistrationComponent } from './registration';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'Claim360 | Claims support, made clear' },
  { path: 'register', component: RegistrationComponent, title: 'Create your account | Claim360' },
  { path: '**', redirectTo: '' }
];
