import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthStore } from '../../core/services/auth.store';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import { extractApiError, sanitizeBdPhoneInput } from '../../core/utils/format.utils';
import { UiIconComponent } from '../../shared/components/icons/payledger-icons.component';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, UiIconComponent],
  template: `
    <div class="stack-gap">
      <div>
        <h1 style="margin: 0; font-size: 1.4rem;">Profile &amp; Account Security</h1>
        <p class="muted" style="margin: 0.25rem 0 0;">
          Account: <strong class="mono">{{ auth.user()?.phone }}</strong> • {{ auth.user()?.email }}
        </p>
      </div>

      <div class="grid-2" style="align-items: start;">
        <div class="card">
          <h3 class="card-title" style="margin-bottom: 0.9rem;">Personal Details</h3>
          <form class="form-stack" (ngSubmit)="onSaveProfile()">
            @if (profileMsgText()) {
              <div [class]="profileMsgType() === 'error' ? 'alert alert-error' : 'alert alert-success'">
                {{ profileMsgText() }}
              </div>
            }

            <div class="form-row">
              <div class="field">
                <label for="profFirst">First Name</label>
                <input id="profFirst" name="firstName" class="input" [ngModel]="firstName()" (ngModelChange)="firstName.set($event)" required />
              </div>
              <div class="field">
                <label for="profLast">Last Name</label>
                <input id="profLast" name="lastName" class="input" [ngModel]="lastName()" (ngModelChange)="lastName.set($event)" required />
              </div>
            </div>

            <div class="field">
              <label for="profPhone">Phone (BD 11 Digits)</label>
              <input
                id="profPhone"
                name="phone"
                class="input mono"
                type="tel"
                inputmode="numeric"
                [ngModel]="phone()"
                (ngModelChange)="phone.set(sanitizePhone($event))"
                placeholder="017XXXXXXXX"
                pattern="^01[3-9][0-9]{8}$"
                maxlength="11"
                required
              />
            </div>

            <button type="submit" class="btn btn-primary" [disabled]="savingProfile()">
              {{ savingProfile() ? 'Saving...' : 'Save Profile' }}
            </button>
          </form>
        </div>

        <div class="stack-gap">
          <div class="card">
            <h3 class="card-title" style="margin-bottom: 0.9rem;">Change Password</h3>
            <form class="form-stack" (ngSubmit)="onChangePassword()">
              @if (pwError()) {
                <div class="alert alert-error">{{ pwError() }}</div>
              }
              <div class="field">
                <label for="curPass">Current Password</label>
                <input
                  id="curPass"
                  name="currentPassword"
                  class="input"
                  type="password"
                  [ngModel]="currentPassword()"
                  (ngModelChange)="currentPassword.set($event)"
                  required
                />
              </div>
              <div class="field">
                <label for="newPassProfile">New Password</label>
                <input
                  id="newPassProfile"
                  name="newPassword"
                  class="input"
                  type="password"
                  [ngModel]="newPassword()"
                  (ngModelChange)="newPassword.set($event)"
                  minlength="8"
                  required
                />
                <span class="field-hint">
                  Changing your password revokes all active device sessions.
                </span>
              </div>
              <button type="submit" class="btn btn-primary" [disabled]="savingPw()">
                {{ savingPw() ? 'Updating...' : 'Update Password' }}
              </button>
            </form>
          </div>

          <div class="card">
            <div class="row-between">
              <div>
                <h3 class="card-title">Active Sessions</h3>
                <p class="muted" style="margin: 0.25rem 0 0;">
                  Revoke all refresh tokens across every browser and device.
                </p>
              </div>
              <button type="button" class="btn btn-danger btn-sm" (click)="auth.logoutAll()">
                <app-ui-icon name="shield-alert" [size]="15" />
                Logout All
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ProfileComponent {
  readonly auth = inject(AuthStore);
  private readonly api = inject(PayledgerApiService);
  private readonly router = inject(Router);

  readonly firstName = signal(this.auth.user()?.firstName || '');
  readonly lastName = signal(this.auth.user()?.lastName || '');
  readonly phone = signal(this.auth.user()?.phone || '');
  readonly profileMsgType = signal<'success' | 'error' | ''>('');
  readonly profileMsgText = signal('');
  readonly savingProfile = signal(false);

  readonly currentPassword = signal('');
  readonly newPassword = signal('');
  readonly pwError = signal('');
  readonly savingPw = signal(false);

  protected readonly sanitizePhone = sanitizeBdPhoneInput;

  async onSaveProfile(): Promise<void> {
    this.savingProfile.set(true);
    this.profileMsgText.set('');
    try {
      const res = await firstValueFrom(
        this.api.updateProfile({
          firstName: this.firstName().trim(),
          lastName: this.lastName().trim(),
          phone: this.phone().trim(),
        })
      );
      this.auth.user.set(res.data);
      this.profileMsgType.set('success');
      this.profileMsgText.set('Profile updated successfully.');
    } catch (err) {
      this.profileMsgType.set('error');
      this.profileMsgText.set(extractApiError(err, 'Could not update profile'));
    } finally {
      this.savingProfile.set(false);
    }
  }

  async onChangePassword(): Promise<void> {
    this.savingPw.set(true);
    this.pwError.set('');
    try {
      await firstValueFrom(
        this.api.changePassword({
          currentPassword: this.currentPassword(),
          newPassword: this.newPassword(),
        })
      );
      this.auth.clearSession(false);
      await this.router.navigate(['/login'], {
        replaceUrl: true,
        queryParams: {
          message: 'Password changed and all sessions revoked. Please sign in again.',
        },
      });
    } catch (err) {
      this.pwError.set(extractApiError(err, 'Could not change password'));
      this.savingPw.set(false);
    }
  }
}
