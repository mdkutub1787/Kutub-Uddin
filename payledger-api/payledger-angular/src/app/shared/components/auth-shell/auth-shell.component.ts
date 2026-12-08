import { Component, input } from '@angular/core';
import { BrandLogoIconComponent } from '../icons/payledger-icons.component';

@Component({
  selector: 'app-auth-shell',
  standalone: true,
  imports: [BrandLogoIconComponent],
  template: `
    <div class="auth-page">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-logo">
            <app-brand-logo-icon [size]="28" />
          </div>
          <h1 class="auth-title">{{ title() }}</h1>
          @if (subtitle()) {
            <p class="auth-subtitle">{{ subtitle() }}</p>
          }
        </div>
        <ng-content />
      </div>
    </div>
  `,
})
export class AuthShellComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
