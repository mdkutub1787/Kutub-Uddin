import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthStore } from '../../core/services/auth.store';
import { extractApiError } from '../../core/utils/format.utils';
import { AuthShellComponent } from '../../shared/components/auth-shell/auth-shell.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthShellComponent],
  template: `
    <app-auth-shell
      title="Welcome to PayLedger"
      subtitle="Sign in with your email or username"
    >
      <form class="form-stack" (ngSubmit)="onSubmit()">
        @if (infoMessage()) {
          <div class="alert alert-success">{{ infoMessage() }}</div>
        }
        @if (error()) {
          <div class="alert alert-error">
            <span>{{ error() }}</span>
            @if (needsVerify()) {
              <a [routerLink]="['/verify-email']" [queryParams]="identifier().includes('@') ? { email: identifier().trim() } : {}">
                Verify your email with OTP →
              </a>
            }
          </div>
        }

        <div class="field">
          <label for="identifier">Email or Username</label>
          <input
            id="identifier"
            name="identifier"
            class="input"
            type="text"
            [ngModel]="identifier()"
            (ngModelChange)="identifier.set($event)"
            placeholder="you@example.com or username"
            required
          />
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
            placeholder="••••••••"
            required
          />
        </div>

        <div class="row-between">
          <a routerLink="/forgot-password" class="muted">Forgot password?</a>
          <a routerLink="/verify-email" class="muted">Have an OTP code?</a>
        </div>

        <button class="btn btn-primary btn-full" type="submit" [disabled]="loading()">
          {{ loading() ? 'Signing in...' : 'Sign In' }}
        </button>

        <p class="muted" style="text-align: center; margin: 0.25rem 0 0;">
          Don't have an account? <a routerLink="/register">Create account</a>
        </p>
      </form>
    </app-auth-shell>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly identifier = signal('');
  readonly password = signal('');
  readonly error = signal('');
  readonly needsVerify = signal(false);
  readonly loading = signal(false);
  readonly infoMessage = signal(
    this.route.snapshot.queryParamMap.get('message') || ''
  );

  async onSubmit(): Promise<void> {
    this.error.set('');
    this.needsVerify.set(false);
    this.loading.set(true);
    try {
      await this.auth.login(this.identifier().trim(), this.password());
      await this.router.navigateByUrl('/', { replaceUrl: true });
    } catch (err) {
      const msg = extractApiError(err, 'Login failed');
      this.error.set(msg);
      if (
        (err instanceof HttpErrorResponse && err.status === 403) ||
        msg.toLowerCase().includes('verif')
      ) {
        this.needsVerify.set(true);
      }
    } finally {
      this.loading.set(false);
    }
  }
}
