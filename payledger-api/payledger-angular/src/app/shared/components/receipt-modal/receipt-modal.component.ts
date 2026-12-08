import { Component, effect, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { TransactionReceipt } from '../../../core/models/payledger.models';
import { PayledgerApiService } from '../../../core/services/payledger-api.service';
import { extractApiError, formatDateTime, formatMoney, statusBadgeClass } from '../../../core/utils/format.utils';
import { UiIconComponent } from '../icons/payledger-icons.component';

@Component({
  selector: 'app-receipt-modal',
  standalone: true,
  imports: [UiIconComponent],
  template: `
    @if (referenceId()) {
      <div class="modal-backdrop" (click)="closed.emit()">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <div class="card-header">
            <div>
              <h3 class="card-title">Transaction Digital Receipt</h3>
              <div class="muted mono">TrxID: {{ referenceId() }}</div>
            </div>
            <div class="row-actions no-print">
              @if (receipt()) {
                <button type="button" class="btn btn-secondary btn-sm" (click)="printPage()">
                  <app-ui-icon name="printer" [size]="15" />
                  Print
                </button>
              }
              <button type="button" class="btn btn-ghost btn-sm" (click)="closed.emit()" aria-label="Close receipt">
                <app-ui-icon name="close" [size]="18" />
              </button>
            </div>
          </div>

          @if (loading()) {
            <p class="muted">Loading receipt...</p>
          }
          @if (error()) {
            <div class="alert alert-error">{{ error() }}</div>
          }

          @if (receipt(); as r) {
            <div class="stack-gap">
              <div class="card" style="background: var(--surface-alt); box-shadow: none;">
                <div class="row-between">
                  <span class="muted">Amount</span>
                  <strong style="font-size: 1.25rem;">{{ fmtMoney(r.amount, r.currency) }}</strong>
                </div>
                <div class="row-between" style="margin-top: 0.5rem;">
                  <span class="muted">Type / Status</span>
                  <span class="row-actions">
                    <span class="badge badge-neutral">{{ r.type }}</span>
                    <span [class]="badgeClass(r.status)">{{ r.status }}</span>
                  </span>
                </div>
                <div class="row-between" style="margin-top: 0.5rem;">
                  <span class="muted">Timestamp</span>
                  <span>{{ fmtDate(r.transactionTimestamp) }}</span>
                </div>
                @if (r.sourceWalletNumber) {
                  <div class="row-between" style="margin-top: 0.5rem;">
                    <span class="muted">From</span>
                    <span>
                      {{ r.sourceOwnerName || 'Account' }} (<span class="mono">{{ r.sourceWalletNumber }}</span>)
                    </span>
                  </div>
                }
                @if (r.destinationWalletNumber) {
                  <div class="row-between" style="margin-top: 0.5rem;">
                    <span class="muted">To</span>
                    <span>
                      {{ r.destinationOwnerName || 'Account' }} (<span class="mono">{{ r.destinationWalletNumber }}</span>)
                    </span>
                  </div>
                }
                @if (r.description) {
                  <div class="row-between" style="margin-top: 0.5rem;">
                    <span class="muted">Note</span>
                    <span>{{ r.description }}</span>
                  </div>
                }
              </div>

              <div>
                <h4 style="margin: 0 0 0.5rem; font-size: 0.92rem;">Double-Entry Ledger Entries</h4>
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Entry</th>
                        <th>Wallet</th>
                        <th>Amount</th>
                        <th>Balance After</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (entry of r.ledgerEntries; track entry.id) {
                        <tr>
                          <td>
                            <span [class]="entry.entryType === 'CREDIT' ? 'badge badge-success' : 'badge badge-warning'">
                              {{ entry.entryType }}
                            </span>
                          </td>
                          <td class="mono">{{ entry.walletNumber }}</td>
                          <td>{{ fmtMoney(entry.amount, r.currency) }}</td>
                          <td>{{ fmtMoney(entry.balanceAfter, r.currency) }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class ReceiptModalComponent {
  private readonly api = inject(PayledgerApiService);

  readonly referenceId = input<string>('');
  readonly closed = output<void>();

  readonly receipt = signal<TransactionReceipt | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  protected readonly fmtMoney = formatMoney;
  protected readonly fmtDate = formatDateTime;
  protected readonly badgeClass = statusBadgeClass;

  constructor() {
    effect(() => {
      const ref = this.referenceId();
      if (!ref) {
        this.receipt.set(null);
        this.error.set('');
        return;
      }
      void this.loadReceipt(ref);
    });
  }

  private async loadReceipt(ref: string): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    this.receipt.set(null);
    try {
      const res = await firstValueFrom(this.api.getReceipt(ref));
      this.receipt.set(res.data);
    } catch (err) {
      this.error.set(extractApiError(err, 'Failed to load receipt'));
    } finally {
      this.loading.set(false);
    }
  }

  printPage(): void {
    window.print();
  }
}
