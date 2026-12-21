import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationService } from './services/notification.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  private readonly notificationService = inject(NotificationService);
  readonly notificationMessage = this.notificationService.message;

  dismissNotification(): void {
    this.notificationService.dismiss();
  }
}
