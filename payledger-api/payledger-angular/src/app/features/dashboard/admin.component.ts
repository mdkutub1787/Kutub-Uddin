import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { UserRole, WalletLookup } from '../../core/models/payledger.models';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import {
  createIdempotencyKey,
  extractApiError,
  formatMoney,
  sanitizeBdPhoneInput,
} from '../../core/utils/format.utils';
import { UiIconComponent } from '../../shared/components/icons/payledger-icons.component';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, UiIconComponent],
  template: `
    <div class="stack-gap">
      <div>
        <h1 style="margin: 0; font-size: 1.4rem;">
          <app-ui-icon name="shield" [size]="22" />
          Admin Treasury &amp; Risk Portal
        </h1>
        <p class="muted" style="margin: 0.25rem 0 0;">
          Only ADMIN can mint/issue Treasury Cash In to customer or agent phone numbers.
        </p>
      </div>

      <div class="grid-2" style="align-items: start;">
        <div class="card">
          <h3 class="card-title" style="margin-bottom: 0.9rem;">Treasury Cash In (Fund User / Agent)</h3>

          <form class="form-stack" (ngSubmit)="onTreasuryCashIn()">
            @if (cashInMsgText()) {
              <div [class]="cashInMsgType() === 'error' ? 'alert alert-error' : 'alert alert-success'">
                {{ cashInMsgText() }}
              </div>
            }

            <div class="form-row">
              <div class="field">
                <label for="admTarget">BD Phone Number (11 Digits)</label>
                <div class="row-actions">
                  <input
                    id="admTarget"
                    name="target"
                    class="input mono"
                    style="flex: 1;"
                    type="tel"
                    inputmode="numeric"
                    [ngModel]="target()"
                    (ngModelChange)="onTargetChange($event)"
                    placeholder="017XXXXXXXX"
                    pattern="^01[3-9][0-9]{8}$"
                    maxlength="11"
                    required
                  />
                  <button type="button" class="btn btn-secondary btn-sm" (click)="onLookup()">Verify</button>
                </div>
              </div>

              <div class="field">
                <label for="admCurrency">Currency</label>
                <input
                  id="admCurrency"
                  name="currency"
                  class="input"
                  [ngModel]="currency()"
                  (ngModelChange)="currency.set($event.toUpperCase())"
                  maxlength="3"
                  required
                />
              </div>
            </div>

            @if (recipient(); as r) {
              <div class="alert alert-info">
                <span class="row-actions">
                  <app-ui-icon name="check-circle" [size]="16" />
                  <strong>{{ r.ownerName }}</strong> • <span class="mono">{{ r.walletNumber }}</span>
                </span>
              </div>
            }

            <div class="field">
              <label for="admAmount">Amount ({{ currency() }})</label>
              <input
                id="admAmount"
                name="amount"
                class="input amount-input-hero mono"
                type="number"
                step="0.01"
                min="0.01"
                [ngModel]="amount()"
                (ngModelChange)="amount.set($event)"
                placeholder="1000.00"
                required
              />
              <div class="amount-presets" style="margin-top: 0.35rem;">
                @for (p of presets; track p) {
                  <button type="button" class="preset-btn" (click)="amount.set(p + '')">
                    +{{ p.toLocaleString() }}
                  </button>
                }
              </div>
            </div>

            <div class="field">
              <label for="admDesc">Note</label>
              <input
                id="admDesc"
                name="description"
                class="input"
                [ngModel]="description()"
                (ngModelChange)="description.set($event)"
                placeholder="Initial balance / Agent float"
              />
            </div>

            <button type="submit" class="btn btn-primary btn-full" [disabled]="cashInLoading()">
              {{ cashInLoading() ? 'Crediting...' : 'Credit Wallet (Cash In)' }}
              <app-ui-icon name="arrow-right" [size]="16" />
            </button>
          </form>
        </div>

        <div class="stack-gap">
          <div class="card">
            <h3 class="card-title" style="margin-bottom: 0.9rem;">
              <app-ui-icon name="user-cog" [size]="18" />
              Assign Agent / Customer Role
            </h3>
            <form class="form-stack" (ngSubmit)="onRoleUpdate()">
              @if (roleMsgText()) {
                <div [class]="roleMsgType() === 'error' ? 'alert alert-error' : 'alert alert-success'">
                  {{ roleMsgText() }}
                </div>
              }
              <div class="field">
                <label for="roleTarget">User BD Phone Number (11 Digits)</label>
                <input
                  id="roleTarget"
                  name="roleTarget"
                  class="input mono"
                  type="tel"
                  inputmode="numeric"
                  [ngModel]="roleTarget()"
                  (ngModelChange)="roleTarget.set(sanitizePhone($event))"
                  placeholder="017XXXXXXXX"
                  pattern="^01[3-9][0-9]{8}$"
                  maxlength="11"
                  required
                />
              </div>
              <div class="field">
                <label for="roleSelect">New Role</label>
                <select
                  id="roleSelect"
                  name="newRole"
                  class="select"
                  [ngModel]="newRole()"
                  (ngModelChange)="newRole.set($event)"
                >
                  <option value="AGENT">AGENT (Can Cash In to Customers)</option>
                  <option value="USER">USER (Standard Customer)</option>
                </select>
              </div>
              <button type="submit" class="btn btn-secondary" [disabled]="roleLoading()">
                {{ roleLoading() ? 'Updating...' : 'Update User Role' }}
              </button>
            </form>
          </div>

          <div class="card">
            <h3 class="card-title" style="margin-bottom: 0.9rem;">Wallet Freeze &amp; Reversal Controls</h3>
            @if (riskMsgText()) {
              <div
                [class]="riskMsgType() === 'error' ? 'alert alert-error' : 'alert alert-success'"
                style="margin-bottom: 0.8rem;"
              >
                {{ riskMsgText() }}
              </div>
            }

            <div class="form-stack">
              <div class="field">
                <label for="riskWallet">Wallet Number</label>
                <div class="row-actions">
                  <input
                    id="riskWallet"
                    name="riskWallet"
                    class="input mono"
                    style="flex: 1;"
                    [ngModel]="riskWallet()"
                    (ngModelChange)="riskWallet.set($event)"
                    placeholder="01763001787"
                  />
                  <button type="button" class="btn btn-danger btn-sm" (click)="onWalletStatus(true)">
                    <app-ui-icon name="lock" [size]="14" />
                    Freeze
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="onWalletStatus(false)">
                    <app-ui-icon name="unlock" [size]="14" />
                    Unfreeze
                  </button>
                </div>
              </div>

              <form (ngSubmit)="onReverse()" class="field">
                <label for="revRef">Reverse Transaction TrxID</label>
                <div class="row-actions">
                  <input
                    id="revRef"
                    name="reverseRef"
                    class="input mono"
                    style="flex: 1;"
                    [ngModel]="reverseRef()"
                    (ngModelChange)="reverseRef.set($event)"
                    placeholder="TrxID (e.g. D7K4M9P2XQ)"
                  />
                  <button type="submit" class="btn btn-secondary btn-sm">
                    <app-ui-icon name="rotate" [size]="14" />
                    Reverse
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class AdminComponent {
  private readonly api = inject(PayledgerApiService);

  readonly target = signal('');
  readonly currency = signal('BDT');
  readonly recipient = signal<WalletLookup | null>(null);
  readonly amount = signal('');
  readonly description = signal('');
  readonly cashInMsgType = signal<'success' | 'error' | ''>('');
  readonly cashInMsgText = signal('');
  readonly cashInLoading = signal(false);

  readonly roleTarget = signal('');
  readonly newRole = signal<UserRole>('AGENT');
  readonly roleMsgType = signal<'success' | 'error' | ''>('');
  readonly roleMsgText = signal('');
  readonly roleLoading = signal(false);

  readonly riskWallet = signal('');
  readonly reverseRef = signal('');
  readonly riskMsgType = signal<'success' | 'error' | ''>('');
  readonly riskMsgText = signal('');

  readonly presets = [500, 1000, 5000, 10000, 50000];
  protected readonly sanitizePhone = sanitizeBdPhoneInput;

  onTargetChange(val: string): void {
    this.target.set(sanitizeBdPhoneInput(val));
    this.recipient.set(null);
  }

  async onLookup(): Promise<void> {
    const clean = this.target().trim();
    if (!clean) return;
    this.cashInMsgText.set('');
    try {
      const res = await firstValueFrom(this.api.lookupWallet(clean, this.currency().trim().toUpperCase()));
      this.recipient.set(res.data);
    } catch (err) {
      this.recipient.set(null);
      this.cashInMsgType.set('error');
      this.cashInMsgText.set(extractApiError(err, 'Target wallet not found'));
    }
  }

  async onTreasuryCashIn(): Promise<void> {
    this.cashInLoading.set(true);
    this.cashInMsgText.set('');
    try {
      const res = await firstValueFrom(
        this.api.adminCashIn({
          target: this.target().trim(),
          currency: this.currency().trim().toUpperCase() || 'BDT',
          amount: Number(this.amount()),
          idempotencyKey: createIdempotencyKey(),
          description: this.description().trim() || 'Admin Treasury Cash In',
        })
      );
      this.cashInMsgType.set('success');
      this.cashInMsgText.set(
        `Cash In completed: ${formatMoney(res.data?.amount, res.data?.currency)} credited to ${res.data?.destinationWalletNumber} (TrxID: ${res.data?.referenceId})`
      );
      this.amount.set('');
      this.description.set('');
    } catch (err) {
      this.cashInMsgType.set('error');
      this.cashInMsgText.set(extractApiError(err, 'Treasury Cash In failed'));
    } finally {
      this.cashInLoading.set(false);
    }
  }

  async onRoleUpdate(): Promise<void> {
    this.roleLoading.set(true);
    this.roleMsgText.set('');
    try {
      const res = await firstValueFrom(
        this.api.adminUpdateRole({
          target: this.roleTarget().trim(),
          role: this.newRole(),
        })
      );
      this.roleMsgType.set('success');
      this.roleMsgText.set(`${res.data?.fullName} (${res.data?.phone}) is now ${res.data?.role}.`);
    } catch (err) {
      this.roleMsgType.set('error');
      this.roleMsgText.set(extractApiError(err, 'Could not update role'));
    } finally {
      this.roleLoading.set(false);
    }
  }

  async onWalletStatus(freeze: boolean): Promise<void> {
    const clean = this.riskWallet().trim();
    if (!clean) return;
    this.riskMsgText.set('');
    try {
      const res = await firstValueFrom(
        freeze ? this.api.adminFreezeWallet(clean) : this.api.adminUnfreezeWallet(clean)
      );
      this.riskMsgType.set('success');
      this.riskMsgText.set(`Wallet ${res.data?.walletNumber} status is now ${res.data?.status}.`);
    } catch (err) {
      this.riskMsgType.set('error');
      this.riskMsgText.set(extractApiError(err, 'Could not update wallet status'));
    }
  }

  async onReverse(): Promise<void> {
    const ref = this.reverseRef().trim();
    if (!ref) return;
    this.riskMsgText.set('');
    try {
      const res = await firstValueFrom(this.api.adminReverseTransaction(ref));
      this.riskMsgType.set('success');
      this.riskMsgText.set(`Reversed transaction ${ref}. Reversal TrxID: ${res.data?.referenceId}`);
      this.reverseRef.set('');
    } catch (err) {
      this.riskMsgType.set('error');
      this.riskMsgText.set(extractApiError(err, 'Could not reverse transaction'));
    }
  }
}
