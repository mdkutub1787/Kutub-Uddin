import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  Beneficiary,
  TransferQuote,
  WalletLookup,
  WalletTransaction,
} from '../../core/models/payledger.models';
import { AuthStore } from '../../core/services/auth.store';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import {
  createIdempotencyKey,
  extractApiError,
  formatDateTime,
  formatMoney,
  isValidBdPhone,
  sanitizeBdPhoneInput,
} from '../../core/utils/format.utils';
import { ReceiptModalComponent } from '../../shared/components/receipt-modal/receipt-modal.component';
import { UiIconComponent } from '../../shared/components/icons/payledger-icons.component';

@Component({
  selector: 'app-operations',
  standalone: true,
  imports: [FormsModule, RouterLink, ReceiptModalComponent, UiIconComponent],
  template: `
    <div class="stack-gap">
      <div class="row-between">
        <div>
          <h1 style="margin: 0; font-size: 1.4rem;">
            @if (tab() === 'transfer') {
              {{ isAgent() ? 'Agent Cash In' : 'Send Money' }}
            } @else if (tab() === 'deposit') {
              Treasury Deposit (Admin)
            } @else {
              Cash Out (Withdraw)
            }
          </h1>
          <p class="muted" style="margin: 0.25rem 0 0;">
            {{
              isAgent()
                ? 'Transfer float from your Agent wallet to any 11-digit BD customer number.'
                : 'Enter an 11-digit BD number to auto-verify recipient name and send instantly.'
            }}
          </p>
        </div>

        <div class="tabs">
          <button type="button" class="tab-btn" [class.active]="tab() === 'transfer'" (click)="setTab('transfer')">
            {{ isAgent() ? 'Agent Cash In' : 'Send Money' }}
          </button>
          @if (isAdmin()) {
            <button type="button" class="tab-btn" [class.active]="tab() === 'deposit'" (click)="setTab('deposit')">
              Deposit (Admin)
            </button>
          }
          <button type="button" class="tab-btn" [class.active]="tab() === 'withdraw'" (click)="setTab('withdraw')">
            Cash Out
          </button>
        </div>
      </div>

      @if (tab() === 'transfer') {
        <div class="card" style="max-width: 640px; width: 100%;">
          @if (error()) {
            <div class="alert alert-error" style="margin-bottom: 1rem;">{{ error() }}</div>
          }

          @if (sendStep() === 'form') {
            <form class="form-stack" (ngSubmit)="onReviewTransfer()">
              <div class="confirm-summary" style="gap: 0.45rem;">
                <div class="row-between">
                  <span class="muted">
                    Sending from <strong class="mono">{{ walletNumber() }}</strong>
                  </span>
                  <strong>{{ fmtMoney(selectedWallet()?.balance, currentCurrency()) }}</strong>
                </div>
                @if (auth.wallets().length > 1) {
                  <div class="row-actions" style="justify-content: flex-start;">
                    @for (w of auth.wallets(); track w.id) {
                      <button
                        type="button"
                        class="preset-btn"
                        [class.active]="w.walletNumber === walletNumber()"
                        (click)="walletNumber.set(w.walletNumber)"
                      >
                        {{ w.currency }}: {{ fmtMoney(w.balance, w.currency) }}
                      </button>
                    }
                  </div>
                }
              </div>

              @if (selectedWallet(); as sw) {
                @if (sw.balance <= 0) {
                  <div class="alert alert-info">
                    @if (isAdmin()) {
                      <a routerLink="/admin" class="btn btn-secondary btn-sm">Go to Admin Treasury Cash In</a>
                    } @else {
                      <span>
                        Your balance is 0.00 {{ sw.currency }}. Receive Cash In from an Agent or Admin to
                        <strong class="mono">{{ auth.user()?.phone }}</strong> first.
                      </span>
                    }
                  </div>
                }
              }

              <div class="field">
                <label for="recipientPhone">To — BD Phone Number (11 Digits)</label>
                <input
                  id="recipientPhone"
                  name="recipientPhone"
                  class="input mono"
                  style="font-size: 1.08rem;"
                  type="tel"
                  inputmode="numeric"
                  [ngModel]="targetInput()"
                  (ngModelChange)="onTargetChange($event)"
                  placeholder="017XXXXXXXX"
                  pattern="^01[3-9][0-9]{8}$"
                  maxlength="11"
                  required
                />
                <span class="field-hint">
                  {{ targetInput().length }}/11 digits • Auto-verifies when 11 valid BD digits are entered
                </span>
              </div>

              @if (lookupLoading()) {
                <div class="muted" style="font-size: 0.86rem;">Verifying recipient name...</div>
              }
              @if (lookupError()) {
                <div class="alert alert-error">{{ lookupError() }}</div>
              }

              @if (recipient(); as r) {
                <div class="recipient-chip">
                  <div class="recipient-info">
                    <span class="avatar-circle">{{ initials(r.ownerName) }}</span>
                    <div>
                      <div style="font-weight: 700;">{{ r.ownerName }}</div>
                      <div class="muted mono" style="font-size: 0.82rem;">
                        <app-ui-icon name="phone" [size]="12" />
                        {{ r.phone || r.walletNumber }}
                      </div>
                    </div>
                  </div>
                  <span class="badge badge-success">Verified</span>
                </div>
              }

              @if (beneficiaries().length > 0) {
                <div>
                  <div class="row-between" style="margin-bottom: 0.4rem;">
                    <span class="muted" style="font-weight: 600;">Saved Numbers</span>
                    <a routerLink="/beneficiaries" class="muted">Manage</a>
                  </div>
                  <div class="amount-presets" style="justify-content: flex-start;">
                    @for (b of beneficiaries(); track b.id) {
                      <button
                        type="button"
                        class="preset-btn"
                        [class.active]="targetInput() === sanitizePhone(b.walletNumber)"
                        (click)="onTargetChange(b.walletNumber)"
                      >
                        {{ b.nickname }} ({{ b.walletNumber }})
                      </button>
                    }
                  </div>
                </div>
              }

              <div class="field">
                <label for="sendAmount">Amount ({{ currentCurrency() }})</label>
                <input
                  id="sendAmount"
                  name="amount"
                  class="input amount-input-hero mono"
                  type="number"
                  step="0.01"
                  min="0.01"
                  [ngModel]="amount()"
                  (ngModelChange)="amount.set($event)"
                  placeholder="0.00"
                  required
                />
              </div>

              <div class="amount-presets">
                @for (preset of quickAmounts; track preset) {
                  <button type="button" class="preset-btn" (click)="amount.set(preset + '')">
                    {{ currencyLabel() }}{{ preset.toLocaleString() }}
                  </button>
                }
              </div>

              @if (quote(); as q) {
                <div class="confirm-summary" style="font-size: 0.88rem;">
                  <div class="row-between">
                    <span class="muted">Fee ({{ q.feeRatePercent }}%)</span>
                    <span>{{ fmtMoney(q.feeAmount, q.currency) }}</span>
                  </div>
                  <div class="row-between">
                    <span class="muted">Total Debit</span>
                    <strong>{{ fmtMoney(q.totalDebitAmount, q.currency) }}</strong>
                  </div>
                </div>
              }

              <div class="field">
                <label for="sendRef">Reference / Note (optional)</label>
                <input
                  id="sendRef"
                  name="description"
                  class="input"
                  [ngModel]="description()"
                  (ngModelChange)="description.set($event)"
                  placeholder="e.g. Lunch, Rent, Gift"
                  maxlength="255"
                />
              </div>

              <button
                type="submit"
                class="btn btn-primary btn-full"
                [disabled]="lookupLoading() || !recipient() || numericAmount() <= 0 || !walletNumber()"
              >
                Review &amp; Send Money
                <app-ui-icon name="arrow-right" [size]="16" />
              </button>
            </form>
          }

          @if (sendStep() === 'confirm' && recipient(); as r) {
            <div class="form-stack">
              <div class="recipient-chip">
                <div class="recipient-info">
                  <span class="avatar-circle">{{ initials(r.ownerName) }}</span>
                  <div>
                    <div class="muted" style="font-size: 0.78rem;">Sending money to</div>
                    <div style="font-weight: 700;">{{ r.ownerName }}</div>
                    <div class="muted mono" style="font-size: 0.82rem;">{{ r.walletNumber }}</div>
                  </div>
                </div>
              </div>

              <div class="confirm-summary">
                <div class="row-between">
                  <span class="muted">From Wallet</span>
                  <span class="mono">{{ walletNumber() }}</span>
                </div>
                <div class="row-between">
                  <span class="muted">Send Amount</span>
                  <strong>{{ fmtMoney(numericAmount(), currentCurrency()) }}</strong>
                </div>
                <div class="row-between">
                  <span class="muted">Charge / Fee</span>
                  <span>{{ fmtMoney(quote()?.feeAmount ?? 0, currentCurrency()) }}</span>
                </div>
                <div class="row-between">
                  <span class="muted">Total Debit</span>
                  <strong style="font-size: 1.1rem;">
                    {{ fmtMoney(quote()?.totalDebitAmount ?? numericAmount(), currentCurrency()) }}
                  </strong>
                </div>
                <div class="row-between">
                  <span class="muted">Remaining Balance</span>
                  <span>{{ fmtMoney(remainingAfterTransfer(), currentCurrency()) }}</span>
                </div>
                @if (description().trim()) {
                  <div class="row-between">
                    <span class="muted">Reference</span>
                    <span>{{ description().trim() }}</span>
                  </div>
                }
              </div>

              <div class="row-between">
                <button
                  type="button"
                  class="btn btn-secondary"
                  [disabled]="loading()"
                  (click)="sendStep.set('form'); error.set('')"
                >
                  <app-ui-icon name="arrow-left" [size]="16" />
                  Edit
                </button>
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="loading()"
                  (click)="onConfirmTransfer()"
                >
                  <app-ui-icon name="send" [size]="16" />
                  {{ loading() ? 'Sending Money...' : 'Confirm & Send Money' }}
                </button>
              </div>
            </div>
          }

          @if (sendStep() === 'done' && resultTx(); as tx) {
            <div class="stack-gap">
              <div class="success-banner">
                <span style="color: var(--success);">
                  <app-ui-icon name="check-circle" [size]="46" />
                </span>
                <h2 style="margin: 0.25rem 0 0; color: var(--success);">
                  {{ isAgent() ? 'Agent Cash In Successful!' : 'Send Money Successful!' }}
                </h2>
                <p class="muted" style="margin: 0;">
                  {{ fmtMoney(tx.amount, tx.currency) }} sent to
                  <strong>{{ recipient()?.ownerName || tx.destinationWalletNumber }}</strong>
                </p>
              </div>

              <div class="confirm-summary">
                <div class="row-between">
                  <span class="muted">Recipient Number</span>
                  <span class="mono">{{ tx.destinationWalletNumber }}</span>
                </div>
                <div class="row-between">
                  <span class="muted">TrxID</span>
                  <div class="row-actions">
                    <strong class="mono">{{ tx.referenceId }}</strong>
                    <button type="button" class="btn btn-secondary btn-sm" (click)="copyTrx(tx.referenceId)">
                      <app-ui-icon name="copy" [size]="13" />
                      {{ copiedTrx() ? 'Copied' : 'Copy' }}
                    </button>
                  </div>
                </div>
                <div class="row-between">
                  <span class="muted">Time</span>
                  <span>{{ fmtDate(tx.createdAt) }}</span>
                </div>
                <div class="row-between">
                  <span class="muted">Updated Balance</span>
                  <strong>{{ fmtMoney(selectedWallet()?.balance, currentCurrency()) }}</strong>
                </div>
              </div>

              @if (saveNotice()) {
                <div class="alert alert-info">{{ saveNotice() }}</div>
              }

              <div class="row-actions" style="justify-content: center;">
                <button type="button" class="btn btn-secondary" (click)="receiptRef.set(tx.referenceId)">
                  <app-ui-icon name="receipt" [size]="16" />
                  View Digital Receipt
                </button>
                @if (!isAlreadyBeneficiary() && recipient()) {
                  <button type="button" class="btn btn-secondary" (click)="onSaveBeneficiary()">
                    <app-ui-icon name="user-plus" [size]="16" />
                    Save Number
                  </button>
                }
                <button type="button" class="btn btn-primary" (click)="resetSendMoney()">
                  Send Again
                </button>
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="grid-2" style="align-items: start;">
          <div class="card">
            <form class="form-stack" (ngSubmit)="onCashSubmit()">
              @if (error()) {
                <div class="alert alert-error">{{ error() }}</div>
              }

              <div class="field">
                <label for="cashWallet">Wallet</label>
                <select
                  id="cashWallet"
                  name="walletNumber"
                  class="select"
                  [ngModel]="walletNumber()"
                  (ngModelChange)="walletNumber.set($event)"
                  required
                >
                  @for (w of auth.wallets(); track w.id) {
                    <option [value]="w.walletNumber">
                      {{ w.walletNumber }} ({{ w.currency }}) — {{ fmtMoney(w.balance, w.currency) }}
                    </option>
                  }
                </select>
              </div>

              <div class="field">
                <label for="cashAmount">Amount ({{ currentCurrency() }})</label>
                <input
                  id="cashAmount"
                  name="cashAmount"
                  class="input amount-input-hero mono"
                  type="number"
                  step="0.01"
                  min="0.01"
                  [ngModel]="amount()"
                  (ngModelChange)="amount.set($event)"
                  placeholder="500.00"
                  required
                />
                <div class="amount-presets" style="margin-top: 0.4rem;">
                  @for (preset of cashPresets; track preset) {
                    <button type="button" class="preset-btn" (click)="amount.set(preset + '')">
                      +{{ currencyLabel() }}{{ preset.toLocaleString() }}
                    </button>
                  }
                </div>
              </div>

              <div class="field">
                <label for="cashDesc">Note (optional)</label>
                <input
                  id="cashDesc"
                  name="cashDesc"
                  class="input"
                  [ngModel]="description()"
                  (ngModelChange)="description.set($event)"
                  [placeholder]="tab() === 'deposit' ? 'Treasury Cash In note' : 'Cash Out note'"
                  maxlength="255"
                />
              </div>

              <div class="field">
                <label>Idempotency Key</label>
                <div class="row-actions">
                  <input class="input mono" [value]="idempotencyKey()" readonly style="flex: 1; font-size: 0.8rem;" />
                  <button type="button" class="btn btn-secondary btn-sm" (click)="idempotencyKey.set(newKey())">
                    <app-ui-icon name="refresh" [size]="14" />
                  </button>
                </div>
              </div>

              <button type="submit" class="btn btn-primary btn-full" [disabled]="loading() || !walletNumber()">
                {{ loading() ? 'Processing...' : tab() === 'deposit' ? 'Confirm Deposit' : 'Confirm Cash Out' }}
              </button>
            </form>
          </div>

          @if (resultTx(); as tx) {
            <div class="card" style="border-color: #86efac;">
              <h3 class="card-title" style="color: var(--success);">
                {{ tab() === 'deposit' ? 'Deposit Successful' : 'Cash Out Successful' }}
              </h3>
              <div class="stack-gap" style="gap: 0.5rem; margin-top: 0.75rem;">
                <div class="row-between">
                  <span class="muted">TrxID</span>
                  <strong class="mono">{{ tx.referenceId }}</strong>
                </div>
                <div class="row-between">
                  <span class="muted">Amount</span>
                  <strong>{{ fmtMoney(tx.amount, tx.currency) }}</strong>
                </div>
                <button type="button" class="btn btn-secondary btn-sm" (click)="receiptRef.set(tx.referenceId)">
                  <app-ui-icon name="receipt" [size]="15" />
                  Open Digital Receipt
                </button>
              </div>
            </div>
          }
        </div>
      }

      <app-receipt-modal [referenceId]="receiptRef()" (closed)="receiptRef.set('')" />
    </div>
  `,
})
export class OperationsComponent implements OnDestroy {
  readonly auth = inject(AuthStore);
  private readonly api = inject(PayledgerApiService);
  private readonly route = inject(ActivatedRoute);

  readonly isAdmin = computed(() => this.auth.user()?.role === 'ADMIN');
  readonly isAgent = computed(() => this.auth.user()?.role === 'AGENT');

  readonly tab = signal<'transfer' | 'deposit' | 'withdraw'>('transfer');
  readonly walletNumber = signal(this.route.snapshot.queryParamMap.get('wallet') || '');
  readonly sendStep = signal<'form' | 'confirm' | 'done'>('form');
  readonly targetInput = signal(sanitizeBdPhoneInput(this.route.snapshot.queryParamMap.get('to') || ''));

  readonly recipient = signal<WalletLookup | null>(null);
  readonly lookupLoading = signal(false);
  readonly lookupError = signal('');

  readonly amount = signal('');
  readonly description = signal('');
  readonly idempotencyKey = signal(createIdempotencyKey());
  readonly beneficiaries = signal<Beneficiary[]>([]);
  readonly quote = signal<TransferQuote | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly resultTx = signal<WalletTransaction | null>(null);
  readonly receiptRef = signal('');
  readonly saveNotice = signal('');
  readonly copiedTrx = signal(false);

  readonly quickAmounts = [100, 500, 1000, 2000, 5000];
  readonly cashPresets = [500, 1000, 2000, 5000, 10000];

  readonly selectedWallet = computed(
    () => this.auth.wallets().find((w) => w.walletNumber === this.walletNumber()) ?? null
  );
  readonly currentCurrency = computed(() => this.selectedWallet()?.currency || 'BDT');
  readonly currencyLabel = computed(() =>
    this.currentCurrency() === 'BDT' ? '৳' : `${this.currentCurrency()} `
  );
  readonly numericAmount = computed(() => Number(this.amount()) || 0);
  readonly remainingAfterTransfer = computed(() => {
    const bal = Number(this.selectedWallet()?.balance ?? 0);
    const debit = Number(this.quote()?.totalDebitAmount ?? this.numericAmount());
    return Math.max(0, bal - debit);
  });
  readonly isAlreadyBeneficiary = computed(() => {
    const rec = this.recipient();
    if (!rec) return false;
    return this.beneficiaries().some((b) => b.walletNumber === rec.walletNumber);
  });

  protected readonly fmtMoney = formatMoney;
  protected readonly fmtDate = formatDateTime;
  protected readonly sanitizePhone = sanitizeBdPhoneInput;
  protected readonly newKey = createIdempotencyKey;

  private quoteTimer: ReturnType<typeof setTimeout> | null = null;
  private lookupSeq = 0;

  constructor() {
    const rawTab = this.route.snapshot.queryParamMap.get('tab');
    if (rawTab === 'withdraw') {
      this.tab.set('withdraw');
    } else if (rawTab === 'deposit' && this.isAdmin()) {
      this.tab.set('deposit');
    }

    void this.loadBeneficiaries();

    effect(() => {
      const list = this.auth.wallets();
      if (list.length > 0 && !this.walletNumber()) {
        this.walletNumber.set(list[0].walletNumber);
      }
    });

    // Auto-lookup whenever targetInput reaches 11 valid BD digits
    effect(() => {
      const activeTab = this.tab();
      const step = this.sendStep();
      const currency = this.currentCurrency();
      const clean = sanitizeBdPhoneInput(this.targetInput());

      if (activeTab !== 'transfer' || step !== 'form' || !this.selectedWallet()) {
        return;
      }

      if (clean.length < 11) {
        this.recipient.set(null);
        this.lookupError.set('');
        this.lookupLoading.set(false);
        return;
      }

      if (!isValidBdPhone(clean)) {
        this.recipient.set(null);
        this.lookupError.set('Valid BD number must be 11 digits starting with 013–019.');
        this.lookupLoading.set(false);
        return;
      }

      void this.performLookup(clean, currency);
    });

    // Live transfer quote
    effect(() => {
      if (this.quoteTimer) clearTimeout(this.quoteTimer);
      if (this.tab() !== 'transfer' || this.sendStep() !== 'form' || !this.selectedWallet()) {
        return;
      }
      const amt = this.numericAmount();
      const currency = this.currentCurrency();
      if (amt <= 0) {
        this.quote.set(null);
        return;
      }
      this.quoteTimer = setTimeout(() => {
        void this.fetchQuote(amt, currency);
      }, 250);
    });
  }

  private async loadBeneficiaries(): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.listBeneficiaries());
      this.beneficiaries.set(res.data || []);
    } catch {
      this.beneficiaries.set([]);
    }
  }

  private async performLookup(cleanPhone: string, currency: string): Promise<void> {
    const seq = ++this.lookupSeq;
    this.lookupLoading.set(true);
    this.lookupError.set('');
    try {
      const res = await firstValueFrom(this.api.lookupWallet(cleanPhone, currency));
      if (seq === this.lookupSeq) {
        this.recipient.set(res.data);
        this.lookupError.set('');
      }
    } catch (err) {
      if (seq === this.lookupSeq) {
        this.recipient.set(null);
        this.lookupError.set(
          extractApiError(err, 'Recipient wallet not found for this currency.')
        );
      }
    } finally {
      if (seq === this.lookupSeq) {
        this.lookupLoading.set(false);
      }
    }
  }

  private async fetchQuote(amt: number, currency: string): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.getQuote(amt, currency));
      this.quote.set(res.data);
    } catch {
      this.quote.set(null);
    }
  }

  initials(name: string): string {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  onTargetChange(val: string): void {
    this.targetInput.set(sanitizeBdPhoneInput(val));
    this.error.set('');
  }

  setTab(next: 'transfer' | 'deposit' | 'withdraw'): void {
    this.tab.set(next);
    this.error.set('');
    this.resultTx.set(null);
    this.saveNotice.set('');
    this.copiedTrx.set(false);
    this.idempotencyKey.set(createIdempotencyKey());
    if (next === 'transfer') {
      this.sendStep.set('form');
    }
  }

  resetSendMoney(): void {
    this.sendStep.set('form');
    this.recipient.set(null);
    this.targetInput.set('');
    this.lookupError.set('');
    this.amount.set('');
    this.description.set('');
    this.quote.set(null);
    this.resultTx.set(null);
    this.saveNotice.set('');
    this.copiedTrx.set(false);
    this.error.set('');
    this.idempotencyKey.set(createIdempotencyKey());
  }

  async onReviewTransfer(): Promise<void> {
    this.error.set('');
    if (!isValidBdPhone(this.targetInput())) {
      this.error.set('Enter a valid 11-digit BD number (starts with 013–019).');
      return;
    }
    if (!this.recipient()) {
      this.error.set(this.lookupError() || 'Please wait for recipient verification.');
      return;
    }
    const amt = this.numericAmount();
    if (amt <= 0) {
      this.error.set('Enter a valid amount greater than 0.');
      return;
    }
    const sw = this.selectedWallet();
    if (sw && amt > Number(sw.balance)) {
      this.error.set(`Insufficient balance. Available: ${formatMoney(sw.balance, sw.currency)}`);
      return;
    }
    try {
      const qRes = await firstValueFrom(this.api.getQuote(amt, this.currentCurrency()));
      this.quote.set(qRes.data);
    } catch {
      // Keep previous quote if transient error
    }
    this.sendStep.set('confirm');
  }

  async onConfirmTransfer(): Promise<void> {
    const rec = this.recipient();
    if (!rec) return;
    this.error.set('');
    this.loading.set(true);
    try {
      const res = await firstValueFrom(
        this.api.transfer({
          fromWalletNumber: this.walletNumber(),
          toWalletNumber: rec.walletNumber,
          amount: this.numericAmount(),
          idempotencyKey: this.idempotencyKey(),
          description:
            this.description().trim() || (this.isAgent() ? 'Agent Cash In' : 'Send Money'),
        })
      );
      this.resultTx.set(res.data);
      this.sendStep.set('done');
      this.idempotencyKey.set(createIdempotencyKey());
      await Promise.all([this.auth.refreshWallets(), this.auth.refreshUnreadCount()]);
    } catch (err) {
      this.error.set(extractApiError(err, 'Send Money failed'));
    } finally {
      this.loading.set(false);
    }
  }

  async onCashSubmit(): Promise<void> {
    this.error.set('');
    this.resultTx.set(null);
    this.loading.set(true);
    try {
      const payload = {
        walletNumber: this.walletNumber(),
        amount: this.numericAmount(),
        idempotencyKey: this.idempotencyKey(),
        description:
          this.description().trim() ||
          (this.tab() === 'deposit' ? 'Treasury Cash In' : 'Cash Out withdrawal'),
      };
      const res = await firstValueFrom(
        this.tab() === 'deposit' ? this.api.deposit(payload) : this.api.withdraw(payload)
      );
      this.resultTx.set(res.data);
      this.amount.set('');
      this.description.set('');
      this.idempotencyKey.set(createIdempotencyKey());
      await Promise.all([this.auth.refreshWallets(), this.auth.refreshUnreadCount()]);
    } catch (err) {
      this.error.set(extractApiError(err, 'Transaction failed'));
    } finally {
      this.loading.set(false);
    }
  }

  async onSaveBeneficiary(): Promise<void> {
    const rec = this.recipient();
    if (!rec) return;
    try {
      await firstValueFrom(
        this.api.addBeneficiary({
          walletNumber: rec.walletNumber,
          nickname: rec.ownerName || rec.phone,
        })
      );
      this.saveNotice.set('Saved to your contacts!');
      await this.loadBeneficiaries();
    } catch (err) {
      this.saveNotice.set(extractApiError(err, 'Could not save contact'));
    }
  }

  async copyTrx(trxId: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(trxId);
      this.copiedTrx.set(true);
      setTimeout(() => this.copiedTrx.set(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  ngOnDestroy(): void {
    if (this.quoteTimer) clearTimeout(this.quoteTimer);
  }
}
