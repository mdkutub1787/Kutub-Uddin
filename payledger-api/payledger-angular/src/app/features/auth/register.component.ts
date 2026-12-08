import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import { extractApiError, sanitizeBdPhoneInput } from '../../core/utils/format.utils';
import { AuthShellComponent } from '../../shared/components/auth-shell/auth-shell.component';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShellComponent],
  template: `
    <app-auth-shell
      title="Create PayLedger Account"
      subtitle="Your 11-digit BD phone number becomes your default BDT wallet"
    >
      <form class="form-stack" (ngSubmit)="onSubmit()">
        @if (error()) {
          <div class="alert alert-error">{{ error() }}</div>
        }

        <div class="form-row">
          <div class="field">
            <label for="firstName">First Name</label>
            <input id="firstName" name="firstName" class="input" [ngModel]="firstName()" (ngModelChange)="firstName.set($event)" required />
          </div>
          <div class="field">
            <label for="lastName">Last Name</label>
            <input id="lastName" name="lastName" class="input" [ngModel]="lastName()" (ngModelChange)="lastName.set($event)" required />
          </div>
        </div>

        <div class="field">
          <label for="username">Username</label>
          <input
            id="username"
            name="username"
            class="input"
            [ngModel]="username()"
            (ngModelChange)="onUsernameChange($event)"
            placeholder="e.g. kutub_dev"
            minlength="3"
            required
          />
          @if (usernameChecking()) {
            <span class="field-hint">Checking availability...</span>
          } @else if (usernameAvailable() === true) {
            <span class="field-hint ok">Username is available</span>
          } @else if (usernameAvailable() === false) {
            <span class="field-hint err">Username is already taken</span>
          }
        </div>

        <div class="field">
          <label for="email">Email</label>
          <input
            id="email"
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
          <label for="phone">Phone Number (BD 11 Digits — Default BDT Wallet)</label>
          <input
            id="phone"
            name="phone"
            class="input mono"
            type="tel"
            inputmode="numeric"
            [ngModel]="phone()"
            (ngModelChange)="onPhoneChange($event)"
            placeholder="017XXXXXXXX"
            pattern="^01[3-9][0-9]{8}$"
            maxlength="11"
            required
          />
          <span class="field-hint">
            {{ phone().length }}/11 digits (starts with 013–019). Becomes your wallet number.
          </span>
        </div>

        <div class="field">
          <label for="password">Password</label>
          <input
            id="password"
            name="password"
            class="input"
            type="password"
            [ngModel]="password()"
            (ngModelChange)="password.set($event)"
            placeholder="Min 8 chars, include letters & numbers"
            minlength="8"
            required
          />
        </div>

        <button
          class="btn btn-primary btn-full"
          type="submit"
          [disabled]="loading() || usernameAvailable() === false"
        >
          {{ loading() ? 'Creating account...' : 'Register & Send OTP' }}
        </button>

        <p class="muted" style="text-align: center; margin: 0.25rem 0 0;">
          Already have an account? <a routerLink="/login">Sign in</a>
        </p>
      </form>
    </app-auth-shell>
  `,
})
export class RegisterComponent implements OnDestroy {
  private readonly api = inject(PayledgerApiService);
  private readonly router = inject(Router);

  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly username = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly password = signal('');

  readonly usernameChecking = signal(false);
  readonly usernameAvailable = signal<boolean | null>(null);
  readonly error = signal('');
  readonly loading = signal(false);

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;

  onUsernameChange(value: string): void {
    this.username.set(value);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    const clean = value.trim();
    if (clean.length < 3) {
      this.usernameChecking.set(false);
      this.usernameAvailable.set(null);
      return;
    }

    this.usernameChecking.set(true);
    this.debounceTimer = setTimeout(() => {
      void this.checkUsername(clean);
    }, 350);
  }

  private async checkUsername(clean: string): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.checkUsername(clean));
      this.usernameAvailable.set(Boolean(res.data?.available));
    } catch {
      this.usernameAvailable.set(null);
    } finally {
      this.usernameChecking.set(false);
    }
  }

  onPhoneChange(value: string): void {
    this.phone.set(sanitizeBdPhoneInput(value));
  }

  async onSubmit(): Promise<void> {
    this.error.set('');
    this.loading.set(true);
    const cleanEmail = this.email().trim();
    try {
      const res = await firstValueFrom(
        this.api.register({
          firstName: this.firstName().trim(),
          lastName: this.lastName().trim(),
          username: this.username().trim(),
          email: cleanEmail,
          phone: this.phone().trim(),
          password: this.password(),
        })
      );
      await this.router.navigate(['/verify-email'], {
        queryParams: {
          email: cleanEmail,
          message:
            res.message ||
            'Account created! Enter the 6-digit OTP sent to your email.',
        },
      });
    } catch (err) {
      this.error.set(extractApiError(err, 'Registration failed'));
    } finally {
      this.loading.set(false);
    }
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
  }
}
