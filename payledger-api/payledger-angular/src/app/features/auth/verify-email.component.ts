import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import { AuthStore } from '../../core/services/auth.store';
import { extractApiError } from '../../core/utils/format.utils';
import { AuthShellComponent } from '../../shared/components/auth-shell/auth-shell.component';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShellComponent],
  template: `
    <app-auth-shell
      title="Verify Your Email"
      subtitle="Enter the 6-digit OTP code sent to your email"
    >
      <form class="form-stack" (ngSubmit)="onSubmit()">
        @if (message()) {
          <div class="alert alert-success">{{ message() }}</div>
        }
        @if (error()) {
          <div class="alert alert-error">{{ error() }}</div>
        }

        <div class="field">
          <label for="verifyEmail">Email</label>
          <input
            id="verifyEmail"
            name="email"
            class="input"
            type="email"
            [ngModel]="email()"
            (ngModelChange)="email.set($event)"
            placeholder="you@example.com"
            required
          />
        </div>

        <div class="field">
          <label for="otpCode">6-Digit OTP Code</label>
          <input
            id="otpCode"
            name="code"
            class="input mono"
            [ngModel]="code()"
            (ngModelChange)="onCodeChange($event)"
            placeholder="123456"
            pattern="^\\d{6}$"
            maxlength="6"
            required
          />
        </div>

        <button class="btn btn-primary btn-full" type="submit" [disabled]="loading()">
          {{ loading() ? 'Verifying...' : 'Verify & Open Dashboard' }}
        </button>

        <button
          class="btn btn-secondary btn-full"
          type="button"
          (click)="onResend()"
          [disabled]="cooldown() > 0"
        >
          {{ cooldown() > 0 ? 'Resend OTP in ' + cooldown() + 's' : 'Resend OTP' }}
        </button>

        <p class="muted" style="text-align: center; margin: 0.25rem 0 0;">
          <a routerLink="/login">Back to Sign In</a>
        </p>
      </form>
    </app-auth-shell>
  `,
})
export class VerifyEmailComponent implements OnDestroy {
  private readonly auth = inject(AuthStore);
  private readonly api = inject(PayledgerApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly email = signal(this.route.snapshot.queryParamMap.get('email') || '');
  readonly code = signal('');
  readonly message = signal(this.route.snapshot.queryParamMap.get('message') || '');
  readonly error = signal('');
  readonly cooldown = signal(0);
  readonly loading = signal(false);

  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  onCodeChange(val: string): void {
    this.code.set(String(val ?? '').replace(/\D/g, '').slice(0, 6));
  }

  async onSubmit(): Promise<void> {
    this.error.set('');
    this.message.set('');
    this.loading.set(true);
    try {
      await this.auth.verifyEmail(this.email().trim(), this.code().trim());
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (err) {
      this.error.set(extractApiError(err, 'Verification failed'));
    } finally {
      this.loading.set(false);
    }
  }

  async onResend(): Promise<void> {
    const cleanEmail = this.email().trim();
    if (!cleanEmail) {
      this.error.set('Enter your email address first');
      return;
    }
    this.error.set('');
    this.message.set('');
    try {
      const res = await firstValueFrom(this.api.resendVerification(cleanEmail));
      this.message.set(res.message || 'Verification OTP sent to your email.');
      this.startCooldown();
    } catch (err) {
      this.error.set(extractApiError(err, 'Could not resend OTP'));
    }
  }

  private startCooldown(): void {
    this.cooldown.set(60);
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
    this.cooldownTimer = setInterval(() => {
      const next = this.cooldown() - 1;
      if (next <= 0) {
        this.cooldown.set(0);
        if (this.cooldownTimer) clearInterval(this.cooldownTimer);
      } else {
        this.cooldown.set(next);
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    if (this.cooldownTimer) clearInterval(this.cooldownTimer);
  }
}
