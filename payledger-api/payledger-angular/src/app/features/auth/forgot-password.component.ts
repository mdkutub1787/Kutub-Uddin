import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import { extractApiError } from '../../core/utils/format.utils';
import { AuthShellComponent } from '../../shared/components/auth-shell/auth-shell.component';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShellComponent],
  template: `
    <app-auth-shell
      title="Reset Password"
      [subtitle]="step() === 'request' ? 'Receive a 6-digit password reset code via email' : 'Enter the reset OTP and choose a new password'"
    >
      @if (step() === 'request') {
        <form class="form-stack" (ngSubmit)="onRequestOtp()">
          @if (error()) {
            <div class="alert alert-error">{{ error() }}</div>
          }
          <div class="field">
            <label for="resetEmail">Email Address</label>
            <input
              id="resetEmail"
              name="email"
              class="input"
              type="email"
              [ngModel]="email()"
              (ngModelChange)="email.set($event)"
              placeholder="you@example.com"
              required
            />
          </div>
          <button class="btn btn-primary btn-full" type="submit" [disabled]="loading()">
            {{ loading() ? 'Sending...' : 'Send Reset OTP' }}
          </button>
          <p class="muted" style="text-align: center; margin: 0;">
            <a routerLink="/login">Back to Sign In</a>
          </p>
        </form>
      } @else {
        <form class="form-stack" (ngSubmit)="onReset()">
          @if (message()) {
            <div class="alert alert-info">{{ message() }}</div>
          }
          @if (error()) {
            <div class="alert alert-error">{{ error() }}</div>
          }
          <div class="field">
            <label for="confirmEmail">Email</label>
            <input id="confirmEmail" name="confirmEmail" class="input" type="email" [ngModel]="email()" (ngModelChange)="email.set($event)" required />
          </div>
          <div class="field">
            <label for="resetCode">6-Digit OTP</label>
            <input
              id="resetCode"
              name="code"
              class="input mono"
              [ngModel]="code()"
              (ngModelChange)="onCodeChange($event)"
              maxlength="6"
              pattern="^\\d{6}$"
              required
            />
          </div>
          <div class="field">
            <label for="newPass">New Password</label>
            <input
              id="newPass"
              name="newPassword"
              class="input"
              type="password"
              [ngModel]="newPassword()"
              (ngModelChange)="newPassword.set($event)"
              minlength="8"
              placeholder="Min 8 chars, letters & numbers"
              required
            />
          </div>
          <button class="btn btn-primary btn-full" type="submit" [disabled]="loading()">
            {{ loading() ? 'Resetting...' : 'Reset Password' }}
          </button>
          <button class="btn btn-secondary btn-full" type="button" (click)="step.set('request')">
            Use a different email
          </button>
        </form>
      }
    </app-auth-shell>
  `,
})
export class ForgotPasswordComponent {
  private readonly api = inject(PayledgerApiService);
  private readonly router = inject(Router);

  readonly step = signal<'request' | 'reset'>('request');
  readonly email = signal('');
  readonly code = signal('');
  readonly newPassword = signal('');
  readonly message = signal('');
  readonly error = signal('');
  readonly loading = signal(false);

  onCodeChange(val: string): void {
    this.code.set(String(val ?? '').replace(/\D/g, '').slice(0, 6));
  }

  async onRequestOtp(): Promise<void> {
    this.error.set('');
    this.message.set('');
    this.loading.set(true);
    try {
      const res = await firstValueFrom(this.api.forgotPassword(this.email().trim()));
      this.message.set(res.message || 'Password reset OTP sent if the email exists.');
      this.step.set('reset');
    } catch (err) {
      this.error.set(extractApiError(err, 'Request failed'));
    } finally {
      this.loading.set(false);
    }
  }

  async onReset(): Promise<void> {
    this.error.set('');
    this.message.set('');
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.api.resetPassword({
          email: this.email().trim(),
          code: this.code().trim(),
          newPassword: this.newPassword(),
        })
      );
      await this.router.navigate(['/login'], {
        replaceUrl: true,
        queryParams: {
          message: res.message || 'Password reset successful. You can sign in now.',
        },
      });
    } catch (err) {
      this.error.set(extractApiError(err, 'Password reset failed'));
    } finally {
      this.loading.set(false);
    }
  }
}
