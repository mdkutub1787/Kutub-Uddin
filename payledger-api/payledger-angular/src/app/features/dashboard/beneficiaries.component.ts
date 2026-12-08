import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Beneficiary } from '../../core/models/payledger.models';
import { PayledgerApiService } from '../../core/services/payledger-api.service';
import { extractApiError, sanitizeBdPhoneInput } from '../../core/utils/format.utils';
import { UiIconComponent } from '../../shared/components/icons/payledger-icons.component';

@Component({
  selector: 'app-beneficiaries',
  standalone: true,
  imports: [FormsModule, RouterLink, UiIconComponent],
  template: `
    <div class="stack-gap">
      <div>
        <h1 style="margin: 0; font-size: 1.4rem;">Saved Beneficiaries</h1>
        <p class="muted" style="margin: 0.25rem 0 0;">
          Save frequent recipients by 11-digit BD phone number.
        </p>
      </div>

      @if (feedbackText()) {
        <div [class]="feedbackType() === 'error' ? 'alert alert-error' : 'alert alert-success'">
          {{ feedbackText() }}
        </div>
      }

      <div class="card">
        <h3 class="card-title" style="margin-bottom: 0.9rem;">Add Beneficiary</h3>
        <form class="form-row" (ngSubmit)="onAdd()">
          <div class="field">
            <label for="benWallet">BD Phone Number (11 Digits)</label>
            <input
              id="benWallet"
              name="walletNumber"
              class="input mono"
              type="tel"
              inputmode="numeric"
              [ngModel]="walletNumber()"
              (ngModelChange)="walletNumber.set(sanitizePhone($event))"
              placeholder="017XXXXXXXX"
              pattern="^01[3-9][0-9]{8}$"
              maxlength="11"
              required
            />
          </div>
          <div class="field">
            <label for="benNick">Nickname</label>
            <div class="row-actions">
              <input
                id="benNick"
                name="nickname"
                class="input"
                style="flex: 1;"
                [ngModel]="nickname()"
                (ngModelChange)="nickname.set($event)"
                placeholder="e.g. Rahim"
                required
              />
              <button type="submit" class="btn btn-primary" [disabled]="submitting()">
                <app-ui-icon name="plus" [size]="16" />
                {{ submitting() ? 'Saving...' : 'Add' }}
              </button>
            </div>
          </div>
        </form>
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom: 0.9rem;">
          Beneficiary Directory ({{ list().length }})
        </h3>
        @if (loading()) {
          <p class="muted">Loading beneficiaries...</p>
        } @else if (list().length === 0) {
          <p class="muted">No saved beneficiaries yet.</p>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nickname</th>
                  <th>Recipient Name</th>
                  <th>Phone / Wallet</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (b of list(); track b.id) {
                  <tr>
                    <td>
                      @if (editingId() === b.id) {
                        <input
                          class="input"
                          name="editNick"
                          style="padding: 0.35rem 0.5rem; width: 160px;"
                          [ngModel]="editingNickname()"
                          (ngModelChange)="editingNickname.set($event)"
                        />
                      } @else {
                        <strong>{{ b.nickname }}</strong>
                      }
                    </td>
                    <td>{{ b.recipientName || '-' }}</td>
                    <td class="mono">{{ b.walletNumber }}</td>
                    <td>
                      <div class="row-actions">
                        @if (editingId() === b.id) {
                          <button type="button" class="btn btn-primary btn-sm" (click)="onSaveEdit(b.id)">
                            Save
                          </button>
                          <button type="button" class="btn btn-secondary btn-sm" (click)="editingId.set(null)">
                            Cancel
                          </button>
                        } @else {
                          <a
                            routerLink="/operations"
                            [queryParams]="{ tab: 'transfer', to: b.walletNumber }"
                            class="btn btn-primary btn-sm"
                          >
                            <app-ui-icon name="transfer" [size]="14" />
                            Send
                          </a>
                          <button
                            type="button"
                            class="btn btn-secondary btn-sm"
                            (click)="startEdit(b)"
                            aria-label="Edit nickname"
                          >
                            <app-ui-icon name="edit" [size]="14" />
                          </button>
                          <button
                            type="button"
                            class="btn btn-danger btn-sm"
                            (click)="onDelete(b.id)"
                            aria-label="Delete beneficiary"
                          >
                            <app-ui-icon name="trash" [size]="14" />
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </div>
  `,
})
export class BeneficiariesComponent {
  private readonly api = inject(PayledgerApiService);

  readonly list = signal<Beneficiary[]>([]);
  readonly loading = signal(true);
  readonly walletNumber = signal('');
  readonly nickname = signal('');
  readonly editingId = signal<number | null>(null);
  readonly editingNickname = signal('');
  readonly feedbackType = signal<'success' | 'error' | ''>('');
  readonly feedbackText = signal('');
  readonly submitting = signal(false);

  protected readonly sanitizePhone = sanitizeBdPhoneInput;

  constructor() {
    void this.loadList();
  }

  private async loadList(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await firstValueFrom(this.api.listBeneficiaries());
      this.list.set(res.data || []);
    } catch (err) {
      this.feedbackType.set('error');
      this.feedbackText.set(extractApiError(err, 'Failed to load beneficiaries'));
    } finally {
      this.loading.set(false);
    }
  }

  async onAdd(): Promise<void> {
    this.submitting.set(true);
    this.feedbackText.set('');
    try {
      await firstValueFrom(
        this.api.addBeneficiary({
          walletNumber: this.walletNumber().trim(),
          nickname: this.nickname().trim(),
        })
      );
      this.walletNumber.set('');
      this.nickname.set('');
      this.feedbackType.set('success');
      this.feedbackText.set('Beneficiary added.');
      await this.loadList();
    } catch (err) {
      this.feedbackType.set('error');
      this.feedbackText.set(extractApiError(err, 'Could not add beneficiary'));
    } finally {
      this.submitting.set(false);
    }
  }

  startEdit(b: Beneficiary): void {
    this.editingId.set(b.id);
    this.editingNickname.set(b.nickname);
  }

  async onSaveEdit(id: number): Promise<void> {
    this.feedbackText.set('');
    try {
      await firstValueFrom(this.api.updateBeneficiary(id, this.editingNickname().trim()));
      this.editingId.set(null);
      this.editingNickname.set('');
      this.feedbackType.set('success');
      this.feedbackText.set('Beneficiary updated.');
      await this.loadList();
    } catch (err) {
      this.feedbackType.set('error');
      this.feedbackText.set(extractApiError(err, 'Could not update beneficiary'));
    }
  }

  async onDelete(id: number): Promise<void> {
    this.feedbackText.set('');
    try {
      await firstValueFrom(this.api.removeBeneficiary(id));
      this.list.update((prev) => prev.filter((item) => item.id !== id));
      this.feedbackType.set('success');
      this.feedbackText.set('Beneficiary removed.');
    } catch (err) {
      this.feedbackType.set('error');
      this.feedbackText.set(extractApiError(err, 'Could not delete beneficiary'));
    }
  }
}
