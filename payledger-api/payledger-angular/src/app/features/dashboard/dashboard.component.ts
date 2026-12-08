import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { WalletTransaction } from '../../core/models/payledger.models';
import { AuthStore } from '../../core/services/auth.store';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import {
  extractApiError,
  formatDateTime,
  formatMoney,
  statusBadgeClass,
} from '../../core/utils/format.utils';
import {
  CashInIconComponent,
  CashOutIconComponent,
  SavedContactsIconComponent,
  SendMoneyIconComponent,
  StatementsIconComponent,
  UiIconComponent,
  WalletEmblemIconComponent,
} from '../../shared/components/icons/payledger-icons.component';
import { ReceiptModalComponent } from '../../shared/components/receipt-modal/receipt-modal.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    ReceiptModalComponent,
    SendMoneyIconComponent,
    CashInIconComponent,
    CashOutIconComponent,
    SavedContactsIconComponent,
    StatementsIconComponent,
    WalletEmblemIconComponent,
    UiIconComponent,
  ],
  template: `
    <div class="stack-gap">
      <div class="row-between">
        <div>
          <h1 style="margin: 0; font-size: 1.4rem;">
            Hello, {{ auth.user()?.firstName || auth.user()?.fullName }}
          </h1>
          <p class="muted" style="margin: 0.25rem 0 0;">
            Account Number: <strong class="mono">{{ auth.user()?.phone }}</strong> •
            Send money instantly by phone number
          </p>
        </div>

        <form (ngSubmit)="onCreateWallet()" class="row-actions" style="align-items: center;">
          <input
            class="input"
            name="currency"
            style="width: 92px; text-transform: uppercase;"
            [ngModel]="newCurrency()"
            (ngModelChange)="newCurrency.set($event.toUpperCase())"
            maxlength="3"
            placeholder="USD"
            aria-label="New wallet currency"
          />
          <button type="submit" class="btn btn-secondary btn-sm" [disabled]="creatingWallet()">
            <app-ui-icon name="plus" [size]="15" />
            {{ creatingWallet() ? 'Adding...' : 'Add Wallet' }}
          </button>
        </form>
      </div>

      @if (feedbackText()) {
        <div [class]="feedbackType() === 'error' ? 'alert alert-error' : 'alert alert-success'">
          {{ feedbackText() }}
        </div>
      }

      @if (activeWallet(); as aw) {
        @if (aw.balance <= 0) {
          <div class="alert alert-info row-between">
            @if (auth.user()?.role === 'ADMIN') {
              <span>
                Balance is <strong>0.00 {{ aw.currency }}</strong>. Use
                <strong>Admin Cash In</strong> to fund your wallet or any user/agent.
              </span>
              <a routerLink="/admin" class="btn btn-primary btn-sm">Open Admin Cash In</a>
            } @else {
              <span>
                Your wallet starts at <strong>0.00 {{ aw.currency }}</strong>. For financial
                security, users cannot add free balance themselves — receive
                <strong>Cash In</strong> from an Agent or Admin to
                <strong class="mono">{{ auth.user()?.phone }}</strong>.
              </span>
            }
          </div>
        }
      }

      <div class="wallet-grid">
        @for (w of auth.wallets(); track w.id) {
          <div
            class="wallet-card"
            [class.selected]="w.walletNumber === selectedWallet()"
            (click)="selectedWallet.set(w.walletNumber)"
            role="button"
            tabindex="0"
            (keydown.enter)="selectedWallet.set(w.walletNumber)"
          >
            <div class="wallet-currency">
              <span class="row-actions">
                <app-wallet-emblem-icon [size]="18" />
                <strong>{{ w.currency }}</strong>
                @if (w.walletNumber === auth.user()?.phone) {
                  <span class="badge badge-success">Primary</span>
                }
              </span>
              <button
                type="button"
                class="balance-pill"
                (click)="$event.stopPropagation(); showBalance.set(!showBalance())"
              >
                <app-ui-icon [name]="showBalance() ? 'eye-off' : 'eye'" [size]="13" />
                {{ showBalance() ? 'Hide' : 'Tap for Balance' }}
              </button>
            </div>

            <div class="wallet-balance">
              {{ showBalance() ? fmtMoney(w.balance, w.currency) : '•••••• ' + w.currency }}
            </div>

            <div class="wallet-number">
              <span>{{ w.walletNumber }}</span>
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                style="color: #cbd5e1; padding: 0.2rem 0.45rem;"
                (click)="$event.stopPropagation(); copyWallet(w.walletNumber)"
              >
                <app-ui-icon name="copy" [size]="13" />
                {{ copiedWallet() === w.walletNumber ? 'Copied' : 'Copy' }}
              </button>
            </div>
          </div>
        }
      </div>

      <div class="service-grid">
        <a
          routerLink="/operations"
          [queryParams]="{ tab: 'transfer', wallet: selectedWallet() }"
          class="service-tile"
        >
          <span class="service-icon-wrap send">
            <app-send-money-icon [size]="24" />
          </span>
          <span>{{ auth.user()?.role === 'AGENT' ? 'Agent Cash In' : 'Send Money' }}</span>
          <span class="muted" style="font-size: 0.76rem;">
            {{ auth.user()?.role === 'AGENT' ? 'To customer number' : 'By phone number' }}
          </span>
        </a>

        @if (auth.user()?.role === 'ADMIN') {
          <a routerLink="/admin" class="service-tile">
            <span class="service-icon-wrap cashin">
              <app-cash-in-icon [size]="24" />
            </span>
            <span>Treasury Cash In</span>
            <span class="muted" style="font-size: 0.76rem;">Fund user or agent</span>
          </a>
        }

        <a
          routerLink="/operations"
          [queryParams]="{ tab: 'withdraw', wallet: selectedWallet() }"
          class="service-tile"
        >
          <span class="service-icon-wrap cashout">
            <app-cash-out-icon [size]="24" />
          </span>
          <span>Cash Out</span>
          <span class="muted" style="font-size: 0.76rem;">Withdraw funds</span>
        </a>

        <a routerLink="/beneficiaries" class="service-tile">
          <span class="service-icon-wrap contacts">
            <app-saved-contacts-icon [size]="24" />
          </span>
          <span>Saved Numbers</span>
          <span class="muted" style="font-size: 0.76rem;">Quick contacts</span>
        </a>

        <a
          routerLink="/transactions"
          [queryParams]="{ wallet: selectedWallet() }"
          class="service-tile"
        >
          <span class="service-icon-wrap statements">
            <app-statements-icon [size]="24" />
          </span>
          <span>Statements</span>
          <span class="muted" style="font-size: 0.76rem;">History &amp; Ledger</span>
        </a>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">
            Recent Transactions {{ selectedWallet() ? '(' + selectedWallet() + ')' : '' }}
          </h3>
          <a
            routerLink="/transactions"
            [queryParams]="{ wallet: selectedWallet() }"
            class="btn btn-secondary btn-sm"
          >
            View Full History &amp; Ledger
          </a>
        </div>

        @if (txLoading()) {
          <p class="muted">Loading recent transactions...</p>
        } @else if (recentTx().length === 0) {
          <p class="muted">No transactions found for this wallet yet.</p>
        } @else {
          <div class="tx-list">
            @for (tx of recentTx(); track tx.referenceId) {
              <div class="tx-row">
                <div class="tx-row-left">
                  <span [class]="isOutgoing(tx) ? 'tx-icon debit' : 'tx-icon credit'">
                    <app-ui-icon [name]="isOutgoing(tx) ? 'tx-out' : 'tx-in'" [size]="18" />
                  </span>
                  <div>
                    <div style="font-weight: 600;">{{ txTitle(tx) }}</div>
                    <div class="muted" style="font-size: 0.78rem;">
                      TrxID:
                      <span class="mono trx-truncate" [title]="tx.referenceId">
                        {{ tx.referenceId }}
                      </span>
                      • {{ fmtDate(tx.createdAt) }}
                    </div>
                  </div>
                </div>

                <div class="tx-row-right">
                  <div style="text-align: right;">
                    <strong [style.color]="isOutgoing(tx) ? 'var(--danger)' : 'var(--success)'">
                      {{ isOutgoing(tx) ? '-' : '+' }}{{ fmtMoney(tx.amount, tx.currency) }}
                    </strong>
                    <div>
                      <span [class]="badgeClass(tx.status)">{{ tx.status }}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    (click)="receiptRef.set(tx.referenceId)"
                  >
                    <app-ui-icon name="receipt" [size]="14" />
                    Receipt
                  </button>
                </div>
              </div>
            }
          </div>
        }
      </div>

      <app-receipt-modal [referenceId]="receiptRef()" (closed)="receiptRef.set('')" />
    </div>
  `,
})
export class DashboardComponent {
  readonly auth = inject(AuthStore);
  private readonly api = inject(PayledgerApiService);

  readonly selectedWallet = signal('');
  readonly recentTx = signal<WalletTransaction[]>([]);
  readonly txLoading = signal(false);
  readonly newCurrency = signal('USD');
  readonly creatingWallet = signal(false);
  readonly feedbackType = signal<'success' | 'error' | ''>('');
  readonly feedbackText = signal('');
  readonly copiedWallet = signal('');
  readonly showBalance = signal(true);
  readonly receiptRef = signal('');

  readonly activeWallet = computed(() =>
    this.auth.wallets().find((w) => w.walletNumber === this.selectedWallet()) ?? null
  );

  protected readonly fmtMoney = formatMoney;
  protected readonly fmtDate = formatDateTime;
  protected readonly badgeClass = statusBadgeClass;

  constructor() {
    effect(() => {
      const list = this.auth.wallets();
      if (list.length > 0 && !this.selectedWallet()) {
        this.selectedWallet.set(list[0].walletNumber);
      }
    });

    effect(() => {
      const wallet = this.selectedWallet();
      if (!wallet) return;
      void this.loadRecentTx(wallet);
    });
  }

  private async loadRecentTx(wallet: string): Promise<void> {
    this.txLoading.set(true);
    try {
      const res = await firstValueFrom(this.api.getWalletTransactions(wallet, 0, 5));
      this.recentTx.set(res.data?.content || []);
    } catch {
      this.recentTx.set([]);
    } finally {
      this.txLoading.set(false);
    }
  }

  isOutgoing(tx: WalletTransaction): boolean {
    return tx.sourceWalletNumber === this.selectedWallet();
  }

  txTitle(tx: WalletTransaction): string {
    if (tx.type === 'DEPOSIT') return 'Cash In';
    if (tx.type === 'WITHDRAWAL') return 'Cash Out';
    const outgoing = this.isOutgoing(tx);
    const counterparty = outgoing ? tx.destinationWalletNumber : tx.sourceWalletNumber;
    return outgoing
      ? `Sent to ${counterparty || '-'}`
      : `Received from ${counterparty || '-'}`;
  }

  async onCreateWallet(): Promise<void> {
    const code = this.newCurrency().trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      this.feedbackType.set('error');
      this.feedbackText.set('Currency must be a 3-letter uppercase ISO code (e.g. USD, EUR).');
      return;
    }
    this.creatingWallet.set(true);
    this.feedbackText.set('');
    try {
      const res = await firstValueFrom(this.api.createWallet(code));
      await this.auth.refreshWallets();
      if (res.data?.walletNumber) {
        this.selectedWallet.set(res.data.walletNumber);
      }
      this.feedbackType.set('success');
      this.feedbackText.set(`${code} wallet created (${res.data?.walletNumber}).`);
    } catch (err) {
      this.feedbackType.set('error');
      this.feedbackText.set(extractApiError(err, 'Could not create wallet'));
    } finally {
      this.creatingWallet.set(false);
    }
  }

  async copyWallet(num: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(num);
      this.copiedWallet.set(num);
      setTimeout(() => this.copiedWallet.set(''), 1500);
    } catch {
      // Clipboard unavailable
    }
  }
}
