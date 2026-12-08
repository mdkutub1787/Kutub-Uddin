import { Component, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppNotification } from '../../core/models/payledger.models';
import { AuthStore } from '../../core/services/auth.store';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import { extractApiError, formatDateTime } from '../../core/utils/format.utils';
import { ReceiptModalComponent } from '../../shared/components/receipt-modal/receipt-modal.component';
import { UiIconComponent } from '../../shared/components/icons/payledger-icons.component';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [ReceiptModalComponent, UiIconComponent],
  template: `
    <div class="stack-gap">
      <div class="row-between">
        <div>
          <h1 style="margin: 0; font-size: 1.4rem;">Notifications</h1>
          <p class="muted" style="margin: 0.25rem 0 0;">
            Real-time alerts for transfers, deposits, withdrawals, and security events.
          </p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" (click)="onMarkAllRead()">
          <app-ui-icon name="check-all" [size]="15" />
          Mark All Read
        </button>
      </div>

      @if (error()) {
        <div class="alert alert-error">{{ error() }}</div>
      }

      <div class="card">
        @if (loading()) {
          <p class="muted">Loading notifications...</p>
        } @else if (notifications().length === 0) {
          <p class="muted">No notifications yet.</p>
        } @else {
          <div class="stack-gap" style="gap: 0.75rem;">
            @for (n of notifications(); track n.id) {
              <div
                class="card"
                [style.background]="n.read ? 'var(--surface)' : '#f0fdfa'"
                [style.border-color]="n.read ? 'var(--border)' : '#99f6e4'"
                style="box-shadow: none;"
              >
                <div class="row-between">
                  <div class="row-actions">
                    <span style="color: var(--primary);">
                      <app-ui-icon name="bell" [size]="16" />
                    </span>
                    <strong>{{ n.title }}</strong>
                    @if (!n.read) {
                      <span class="badge badge-success">New</span>
                    }
                  </div>
                  <span class="muted">{{ fmtDate(n.createdAt) }}</span>
                </div>

                <p style="margin: 0.45rem 0 0.65rem; font-size: 0.92rem;">{{ n.message }}</p>

                <div class="row-actions">
                  @if (n.referenceId) {
                    <button type="button" class="btn btn-secondary btn-sm" (click)="receiptRef.set(n.referenceId)">
                      <app-ui-icon name="receipt" [size]="14" />
                      View Receipt ({{ n.referenceId }})
                    </button>
                  }
                  @if (!n.read) {
                    <button type="button" class="btn btn-primary btn-sm" (click)="onMarkRead(n.id)">
                      Mark Read
                    </button>
                  }
                </div>
              </div>
            }
          </div>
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
export class NotificationsComponent {
  private readonly api = inject(PayledgerApiService);
  private readonly auth = inject(AuthStore);

  readonly page = signal(0);
  readonly notifications = signal<AppNotification[]>([]);
  readonly totalPages = signal(0);
  readonly lastPage = signal(true);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly receiptRef = signal('');

  protected readonly fmtDate = formatDateTime;

  constructor() {
    effect(() => {
      const p = this.page();
      void this.loadPage(p);
    });
  }

  private async loadPage(pageNum: number): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const res = await firstValueFrom(this.api.listNotifications(pageNum, 15));
      this.notifications.set(res.data?.content || []);
      this.totalPages.set(res.data?.totalPages ?? 0);
      this.lastPage.set(res.data?.last ?? true);
      await this.auth.refreshUnreadCount();
    } catch (err) {
      this.error.set(extractApiError(err, 'Failed to load notifications'));
    } finally {
      this.loading.set(false);
    }
  }

  async onMarkRead(id: number): Promise<void> {
    try {
      await firstValueFrom(this.api.markNotificationRead(id));
      this.notifications.update((list) =>
        list.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
      await this.auth.refreshUnreadCount();
    } catch (err) {
      this.error.set(extractApiError(err, 'Could not mark notification read'));
    }
  }

  async onMarkAllRead(): Promise<void> {
    try {
      await firstValueFrom(this.api.markAllNotificationsRead());
      this.notifications.update((list) => list.map((n) => ({ ...n, read: true })));
      await this.auth.refreshUnreadCount();
    } catch (err) {
      this.error.set(extractApiError(err, 'Could not mark all notifications read'));
    }
  }
}
