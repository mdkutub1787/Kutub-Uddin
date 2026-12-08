import { Component, input } from '@angular/core';

@Component({
  selector: 'app-brand-logo-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="3" y="6" width="26" height="20" rx="5" stroke="currentColor" stroke-width="2.2" fill="rgba(255,255,255,0.12)" />
      <path d="M19 13.5h10v5H19a2.5 2.5 0 0 1 0-5Z" fill="currentColor" />
      <circle cx="22" cy="16" r="1.2" fill="#0f766e" />
      <path d="M8.5 12h6.5M8.5 16h4.5M8.5 20h7.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  `,
})
export class BrandLogoIconComponent {
  readonly size = input(22);
}

@Component({
  selector: 'app-send-money-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="4" y="7" width="20" height="18" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" />
      <path d="M16 12l11-4-4.5 11-2.5-4.2L16 12Z" fill="currentColor" />
      <path d="M9 17h5M9 21h7" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  `,
})
export class SendMoneyIconComponent {
  readonly size = input(24);
}

@Component({
  selector: 'app-cash-in-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="5" y="12" width="22" height="15" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" />
      <path d="M16 4v11m0 0-4-4m4 4 4-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="21.5" cy="19.5" r="2" fill="currentColor" />
    </svg>
  `,
})
export class CashInIconComponent {
  readonly size = input(24);
}

@Component({
  selector: 'app-cash-out-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="5" y="12" width="22" height="15" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" />
      <path d="M16 15V4m0 0-4 4m4-4 4 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="21.5" cy="19.5" r="2" fill="currentColor" />
    </svg>
  `,
})
export class CashOutIconComponent {
  readonly size = input(24);
}

@Component({
  selector: 'app-saved-contacts-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="6" y="4" width="20" height="24" rx="4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" />
      <circle cx="16" cy="13" r="3.2" fill="currentColor" />
      <path d="M10.5 22.5c1.1-2.5 3.1-3.7 5.5-3.7s4.4 1.2 5.5 3.7" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
    </svg>
  `,
})
export class SavedContactsIconComponent {
  readonly size = input(24);
}

@Component({
  selector: 'app-statements-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M8 5h12l5 5v17a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
      <path d="M20 5v5h5M10.5 15h10M10.5 19.5h7M10.5 24h9" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  `,
})
export class StatementsIconComponent {
  readonly size = input(24);
}

@Component({
  selector: 'app-wallet-emblem-icon',
  standalone: true,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="3.5" stroke="currentColor" stroke-width="1.9" fill="rgba(20, 184, 166, 0.16)" />
      <path d="M15 10h7v4h-7a2 2 0 0 1 0-4Z" fill="currentColor" />
      <rect x="5" y="9" width="5" height="3.5" rx="1" fill="currentColor" fill-opacity="0.7" />
    </svg>
  `,
})
export class WalletEmblemIconComponent {
  readonly size = input(18);
}

export type UiIconName =
  | 'dashboard'
  | 'transfer'
  | 'history'
  | 'users'
  | 'bell'
  | 'shield'
  | 'user-check'
  | 'logout'
  | 'shield-check'
  | 'menu'
  | 'close'
  | 'eye'
  | 'eye-off'
  | 'copy'
  | 'plus'
  | 'receipt'
  | 'printer'
  | 'search'
  | 'phone'
  | 'send'
  | 'arrow-left'
  | 'arrow-right'
  | 'tx-in'
  | 'tx-out'
  | 'check-circle'
  | 'user-plus'
  | 'refresh'
  | 'edit'
  | 'trash'
  | 'check-all'
  | 'lock'
  | 'unlock'
  | 'rotate'
  | 'user-cog'
  | 'shield-alert';

@Component({
  selector: 'app-ui-icon',
  standalone: true,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      style="display: inline-block; vertical-align: middle; flex-shrink: 0;"
    >
      @switch (name()) {
        @case ('dashboard') {
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        }
        @case ('transfer') {
          <path d="M8 3 4 7l4 4" />
          <path d="M4 7h16" />
          <path d="m16 21 4-4-4-4" />
          <path d="M20 17H4" />
        }
        @case ('history') {
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" />
        }
        @case ('users') {
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        }
        @case ('bell') {
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        }
        @case ('shield') {
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
        }
        @case ('user-check') {
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <polyline points="16 11 18 13 22 9" />
        }
        @case ('logout') {
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        }
        @case ('shield-check') {
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="m9 12 2 2 4-4" />
        }
        @case ('menu') {
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="18" x2="20" y2="18" />
        }
        @case ('close') {
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        }
        @case ('eye') {
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        }
        @case ('eye-off') {
          <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
          <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
          <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
          <line x1="2" y1="2" x2="22" y2="22" />
        }
        @case ('copy') {
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        }
        @case ('plus') {
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        }
        @case ('receipt') {
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <path d="M14 8H8" />
          <path d="M16 12H8" />
          <path d="M13 16H8" />
        }
        @case ('printer') {
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6" />
          <rect x="6" y="14" width="12" height="8" rx="1" />
        }
        @case ('search') {
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        }
        @case ('phone') {
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        }
        @case ('send') {
          <path d="m22 2-7 20-4-9-9-4Z" />
          <path d="M22 2 11 13" />
        }
        @case ('arrow-left') {
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        }
        @case ('arrow-right') {
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        }
        @case ('tx-in') {
          <path d="M17 7 7 17" />
          <path d="M17 17H7V7" />
        }
        @case ('tx-out') {
          <path d="M7 17 17 7" />
          <path d="M7 7h10v10" />
        }
        @case ('check-circle') {
          <circle cx="12" cy="12" r="10" />
          <path d="m9 12 2 2 4-4" />
        }
        @case ('user-plus') {
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <line x1="19" y1="8" x2="19" y2="14" />
          <line x1="22" y1="11" x2="16" y2="11" />
        }
        @case ('refresh') {
          <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
          <path d="M21 3v5h-5" />
          <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
          <path d="M8 16H3v5" />
        }
        @case ('edit') {
          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
        }
        @case ('trash') {
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        }
        @case ('check-all') {
          <path d="M18 6 7 17l-5-5" />
          <path d="m22 10-7.5 7.5L13 16" />
        }
        @case ('lock') {
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        }
        @case ('unlock') {
          <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 9.9-1" />
        }
        @case ('rotate') {
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        }
        @case ('user-cog') {
          <circle cx="18" cy="15" r="3" />
          <path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
          <path d="M2 21v-2a4 4 0 0 1 4-4h4" />
          <path d="M18 11v1M18 18v1M14.5 13l.9.5M20.6 16.5l.9.5M14.5 17l.9-.5M20.6 13.5l.9-.5" />
        }
        @case ('shield-alert') {
          <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
          <path d="M12 8v4" />
          <path d="M12 16h.01" />
        }
      }
    </svg>
  `,
})
export class UiIconComponent {
  readonly name = input.required<UiIconName>();
  readonly size = input(16);
}
