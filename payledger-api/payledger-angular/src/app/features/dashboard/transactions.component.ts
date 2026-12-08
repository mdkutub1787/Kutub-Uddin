import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { LedgerEntry, WalletTransaction } from '../../core/models/payledger.models';
import { AuthStore } from '../../core/services/auth.store';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import {
  extractApiError,
  formatDateTime,
  formatMoney,
  statusBadgeClass,
} from '../../core/utils/format.utils';
import { ReceiptModalComponent } from '../../shared/components/receipt-modal/receipt-modal.component';
import { UiIconComponent } from '../../shared/components/icons/payledger-icons.component';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [FormsModule, ReceiptModalComponent, UiIconComponent],
  template: `
    <div class="stack-gap">
      <div class="row-between">
        <div>
          <h1 style="margin: 0; font-size: 1.4rem;">Transactions &amp; Double-Entry Ledger</h1>
          <p class="muted" style="margin: 0.25rem 0 0;">
            Inspect wallet transactions, running ledger balances, and digital receipts.
          </p>
        </div>

        <form (ngSubmit)="onLookup()" class="row-actions">
          <input
            class="input mono"
            name="lookupRef"
            style="width: 210px;"
            [ngModel]="lookupRef()"
            (ngModelChange)="lookupRef.set($event)"
            placeholder="Lookup TrxID"
          />
          <button type="submit" class="btn btn-secondary btn-sm">
            <app-ui-icon name="search" [size]="14" />
            Find
          </button>
        </form>
      </div>

      <div class="card">
        <div class="row-between" style="margin-bottom: 1rem;">
          <div class="row-actions">
            <select
              class="select"
              name="selectedWallet"
              style="width: auto; min-width: 230px;"
              [ngModel]="selectedWallet()"
              (ngModelChange)="onWalletChange($event)"
            >
              @for (w of auth.wallets(); track w.id) {
                <option [value]="w.walletNumber">
                  {{ w.walletNumber }} ({{ w.currency }}) — {{ fmtMoney(w.balance, w.currency) }}
                </option>
              }
            </select>

            <div class="tabs">
              <button type="button" class="tab-btn" [class.active]="view() === 'transactions'" (click)="setView('transactions')">
                Transactions
              </button>
              <button type="button" class="tab-btn" [class.active]="view() === 'ledger'" (click)="setView('ledger')">
                Ledger Statement
              </button>
            </div>
          </div>

          <span class="muted">Total records: {{ totalElements() }}</span>
        </div>

        @if (error()) {
          <div class="alert alert-error" style="margin-bottom: 1rem;">{{ error() }}</div>
        }

        @if (loading()) {
          <p class="muted">Loading {{ view() }}...</p>
        } @else if (view() === 'transactions') {
          @if (transactions().length === 0) {
            <p class="muted">No records available for this wallet.</p>
          } @else {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>TrxID</th>
                    <th>Type</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (tx of transactions(); track tx.referenceId) {
                    <tr>
                      <td class="mono">
                        <span class="trx-truncate" [title]="tx.referenceId">{{ tx.referenceId }}</span>
                      </td>
                      <td><span class="badge badge-neutral">{{ tx.type }}</span></td>
                      <td class="mono">{{ tx.sourceWalletNumber || '-' }}</td>
                      <td class="mono">{{ tx.destinationWalletNumber || '-' }}</td>
                      <td><strong>{{ fmtMoney(tx.amount, tx.currency) }}</strong></td>
                      <td><span [class]="badgeClass(tx.status)">{{ tx.status }}</span></td>
                      <td>{{ fmtDate(tx.createdAt) }}</td>
                      <td>
                        <button type="button" class="btn btn-secondary btn-sm" (click)="receiptRef.set(tx.referenceId)">
                          <app-ui-icon name="receipt" [size]="14" />
                          Receipt
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        } @else {
          @if (ledgerEntries().length === 0) {
            <p class="muted">No records available for this wallet.</p>
          } @else {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Entry ID</th>
                    <th>TrxID</th>
                    <th>Entry Type</th>
                    <th>Amount</th>
                    <th>Balance After</th>
                    <th>Timestamp</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (entry of ledgerEntries(); track entry.id) {
                    <tr>
                      <td class="mono">#{{ entry.id }}</td>
                      <td class="mono">
                        <span class="trx-truncate" [title]="entry.transactionReferenceId">{{ entry.transactionReferenceId }}</span>
                      </td>
                      <td>
                        <span [class]="entry.entryType === 'CREDIT' ? 'badge badge-success' : 'badge badge-warning'">
                          {{ entry.entryType }}
                        </span>
                      </td>
                      <td>{{ fmtMoney(entry.amount, currentCurrency()) }}</td>
                      <td><strong>{{ fmtMoney(entry.balanceAfter, currentCurrency()) }}</strong></td>
                      <td>{{ fmtDate(entry.createdAt) }}</td>
                      <td>
                        <button type="button" class="btn btn-secondary btn-sm" (click)="receiptRef.set(entry.transactionReferenceId)">
                          <app-ui-icon name="receipt" [size]="14" />
                          Receipt
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }

        @if (totalPages() > 1) {
          <div class="pagination">
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="page() <= 0" (click)="page.set(page() - 1)">
              Previous
            </button>
            <span class="muted">Page {{ page() + 1 }} of {{ totalPages() }}</span>
            <button type="button" class="btn btn-secondary btn-sm" [disabled]="lastPage()" (click)="page.set(page() + 1)">
              Next
            </button>
          </div>
        }
      </div>

      <app-receipt-modal [referenceId]="receiptRef()" (closed)="receiptRef.set('')" />
    </div>
  `,
})
export class TransactionsComponent {
  readonly auth = inject(AuthStore);
  private readonly api = inject(PayledgerApiService);
  private readonly route = inject(ActivatedRoute);

  readonly selectedWallet = signal(this.route.snapshot.queryParamMap.get('wallet') || '');
  readonly view = signal<'transactions' | 'ledger'>('transactions');
  readonly page = signal(0);
  readonly transactions = signal<WalletTransaction[]>([]);
  readonly ledgerEntries = signal<LedgerEntry[]>([]);
  readonly totalPages = signal(0);
  readonly totalElements = signal(0);
  readonly lastPage = signal(true);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly lookupRef = signal('');
  readonly receiptRef = signal('');

  readonly currentCurrency = computed(() => {
    const w = this.auth.wallets().find((item) => item.walletNumber === this.selectedWallet());
    return w?.currency || 'BDT';
  });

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
      const mode = this.view();
      const pageNum = this.page();
      if (!wallet) return;
      void this.loadData(wallet, mode, pageNum);
    });
  }

  private async loadData(wallet: string, mode: 'transactions' | 'ledger', pageNum: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      if (mode === 'transactions') {
        const res = await firstValueFrom(this.api.getWalletTransactions(wallet, pageNum, 12));
        this.transactions.set(res.data?.content || []);
        this.totalPages.set(res.data?.totalPages ?? 0);
        this.totalElements.set(res.data?.totalElements ?? 0);
        this.lastPage.set(res.data?.last ?? true);
      } else {
        const res = await firstValueFrom(this.api.getWalletLedger(wallet, pageNum, 15));
        this.ledgerEntries.set(res.data?.content || []);
        this.totalPages.set(res.data?.totalPages ?? 0);
        this.totalElements.set(res.data?.totalElements ?? 0);
        this.lastPage.set(res.data?.last ?? true);
      }
    } catch (err) {
      this.error.set(extractApiError(err, 'Could not load records'));
    } finally {
      this.loading.set(false);
    }
  }

  onWalletChange(wallet: string): void {
    this.selectedWallet.set(wallet);
    this.page.set(0);
  }

  setView(mode: 'transactions' | 'ledger'): void {
    this.view.set(mode);
    this.page.set(0);
  }

  async onLookup(): Promise<void> {
    const ref = this.lookupRef().trim();
    if (!ref) return;
    this.error.set('');
    try {
      await firstValueFrom(this.api.getTransactionByRef(ref));
      this.receiptRef.set(ref);
    } catch (err) {
      this.error.set(extractApiError(err, 'Transaction not found'));
    }
  }
}
