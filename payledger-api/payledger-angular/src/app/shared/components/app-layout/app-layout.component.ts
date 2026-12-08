import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from '../../../core/services/auth.store';
import { BrandLogoIconComponent, UiIconComponent } from '../icons/payledger-icons.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BrandLogoIconComponent, UiIconComponent],
  template: `
    <div class="app-shell">
      <div
        class="sidebar-backdrop"
        [class.open]="sidebarOpen()"
        (click)="sidebarOpen.set(false)"
      ></div>

      <aside class="sidebar" [class.open]="sidebarOpen()">
        <div class="sidebar-brand">
          <div class="brand-icon">
            <app-brand-logo-icon [size]="22" />
          </div>
          <div>
            <div class="brand-title">PayLedger</div>
            <div class="brand-sub">{{ portalLabel() }}</div>
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-sm mobile-menu-btn"
            style="margin-left: auto; color: #fff; border-color: #334155;"
            (click)="sidebarOpen.set(false)"
            aria-label="Close menu"
          >
            <app-ui-icon name="close" [size]="16" />
          </button>
        </div>

        <nav class="sidebar-nav">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link" (click)="sidebarOpen.set(false)">
            <span class="nav-link-left">
              <app-ui-icon name="dashboard" [size]="18" />
              <span>Dashboard</span>
            </span>
          </a>
          <a routerLink="/operations" routerLinkActive="active" class="nav-link" (click)="sidebarOpen.set(false)">
            <span class="nav-link-left">
              <app-ui-icon name="transfer" [size]="18" />
              <span>{{ role() === 'AGENT' ? 'Agent Cash In & Send' : 'Send Money & Cash Out' }}</span>
            </span>
          </a>
          <a routerLink="/transactions" routerLinkActive="active" class="nav-link" (click)="sidebarOpen.set(false)">
            <span class="nav-link-left">
              <app-ui-icon name="history" [size]="18" />
              <span>Transactions &amp; Ledger</span>
            </span>
          </a>
          <a routerLink="/beneficiaries" routerLinkActive="active" class="nav-link" (click)="sidebarOpen.set(false)">
            <span class="nav-link-left">
              <app-ui-icon name="users" [size]="18" />
              <span>Saved Numbers</span>
            </span>
          </a>
          <a routerLink="/notifications" routerLinkActive="active" class="nav-link" (click)="sidebarOpen.set(false)">
            <span class="nav-link-left">
              <app-ui-icon name="bell" [size]="18" />
              <span>Notifications</span>
            </span>
            @if (auth.unreadCount() > 0) {
              <span class="nav-badge">{{ auth.unreadCount() }}</span>
            }
          </a>
          @if (role() === 'ADMIN') {
            <a routerLink="/admin" routerLinkActive="active" class="nav-link" (click)="sidebarOpen.set(false)">
              <span class="nav-link-left">
                <app-ui-icon name="shield" [size]="18" />
                <span>Admin Portal</span>
              </span>
            </a>
          }
          <a routerLink="/profile" routerLinkActive="active" class="nav-link" (click)="sidebarOpen.set(false)">
            <span class="nav-link-left">
              <app-ui-icon name="user-check" [size]="18" />
              <span>Profile &amp; Security</span>
            </span>
          </a>
        </nav>

        <div class="sidebar-footer">
          <div class="sidebar-user">
            <div class="row-between" style="gap: 0.4rem;">
              <div class="sidebar-user-name">
                {{ auth.user()?.fullName || auth.user()?.firstName }}
              </div>
              @if (role() !== 'USER') {
                <span class="badge badge-success">{{ role() }}</span>
              }
            </div>
            <div class="sidebar-user-meta mono">{{ auth.user()?.phone }}</div>
          </div>

          <button type="button" class="btn btn-secondary btn-sm btn-full" (click)="auth.logout()">
            <app-ui-icon name="logout" [size]="15" />
            Sign Out
          </button>
          <button
            type="button"
            class="btn btn-ghost btn-sm btn-full"
            style="color: #94a3b8;"
            (click)="auth.logoutAll()"
          >
            <app-ui-icon name="shield-check" [size]="15" />
            Sign Out All Devices
          </button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <button
              type="button"
              class="mobile-menu-btn"
              (click)="sidebarOpen.set(true)"
              aria-label="Open menu"
            >
              <app-ui-icon name="menu" [size]="18" />
            </button>
            <h2 class="page-title">PayLedger Portal</h2>
          </div>

          <div class="row-actions">
            @if (role() === 'ADMIN') {
              <a routerLink="/admin" class="btn btn-secondary btn-sm">
                <app-ui-icon name="shield" [size]="15" />
                Admin Cash In
              </a>
            }
            <a routerLink="/operations" class="btn btn-primary btn-sm">
              <app-ui-icon name="transfer" [size]="15" />
              {{ role() === 'AGENT' ? 'Agent Cash In' : 'Quick Transfer' }}
            </a>
          </div>
        </header>

        <main class="page-content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class AppLayoutComponent {
  readonly auth = inject(AuthStore);
  readonly sidebarOpen = signal(false);

  readonly role = computed(() => this.auth.user()?.role ?? 'USER');
  readonly portalLabel = computed(() => {
    const r = this.role();
    if (r === 'ADMIN') return 'Admin Treasury';
    if (r === 'AGENT') return 'Agent Portal';
    return 'Personal Wallet';
  });
}
