import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthResponse, UserProfile, Wallet } from '../models/payledger.models';
import { PayledgerApiService } from './payledger-api.service';

const ACCESS_TOKEN_KEY = 'payledger_ng_access_token';
const REFRESH_TOKEN_KEY = 'payledger_ng_refresh_token';

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly api = inject(PayledgerApiService);
  private readonly router = inject(Router);

  readonly user = signal<UserProfile | null>(null);
  readonly wallets = signal<Wallet[]>([]);
  readonly unreadCount = signal<number>(0);
  readonly isAuthenticated = computed(() => this.user() !== null);

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  }

  setTokens(accessToken: string | null | undefined, refreshToken: string | null | undefined): void {
    if (accessToken) {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    }
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  }

  clearSession(redirectToLogin = false): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    this.user.set(null);
    this.wallets.set([]);
    this.unreadCount.set(0);
    if (redirectToLogin) {
      void this.router.navigateByUrl('/login');
    }
  }

  async bootstrapSession(): Promise<void> {
    if (!this.getAccessToken() && !this.getRefreshToken()) {
      return;
    }
    try {
      const [profileRes, walletsRes] = await Promise.all([
        firstValueFrom(this.api.getProfile()),
        firstValueFrom(this.api.listWallets()),
      ]);
      this.user.set(profileRes.data);
      this.wallets.set(walletsRes.data || []);
      await this.refreshUnreadCount();
    } catch {
      this.clearSession(false);
    }
  }

  async refreshWallets(): Promise<Wallet[]> {
    const res = await firstValueFrom(this.api.listWallets());
    const list = res.data || [];
    this.wallets.set(list);
    return list;
  }

  async refreshUnreadCount(): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.getUnreadCount());
      this.unreadCount.set(res.data?.unreadCount ?? 0);
    } catch {
      // Ignore transient badge errors
    }
  }

  async applyAuthResponse(payload: AuthResponse): Promise<void> {
    this.setTokens(payload.accessToken, payload.refreshToken);
    this.user.set(payload.user);
    if (payload.wallet) {
      this.wallets.set([payload.wallet]);
    }
    await Promise.all([this.refreshWallets(), this.refreshUnreadCount()]);
  }

  async login(identifier: string, password: string): Promise<void> {
    const res = await firstValueFrom(this.api.login({ identifier, password }));
    await this.applyAuthResponse(res.data);
  }

  async verifyEmail(email: string, code: string): Promise<void> {
    const res = await firstValueFrom(this.api.verifyEmail({ email, code }));
    await this.applyAuthResponse(res.data);
  }

  async logout(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    try {
      if (refreshToken) {
        await firstValueFrom(this.api.logout(refreshToken));
      }
    } catch {
      // Always clear local state
    } finally {
      this.clearSession(true);
    }
  }

  async logoutAll(): Promise<void> {
    try {
      await firstValueFrom(this.api.logoutAll());
    } catch {
      // Ignore API errors when revoking
    } finally {
      this.clearSession(true);
    }
  }
}
