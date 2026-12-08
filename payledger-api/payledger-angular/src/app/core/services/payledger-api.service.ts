import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApiResponse,
  AppNotification,
  AuthResponse,
  Beneficiary,
  LedgerEntry,
  PageResponse,
  RegistrationResponse,
  TransactionReceipt,
  TransferQuote,
  UnreadCount,
  UsernameAvailability,
  UserProfile,
  UserRole,
  Wallet,
  WalletLookup,
  WalletTransaction,
} from '../models/payledger.models';

@Injectable({ providedIn: 'root' })
export class PayledgerApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  // Auth
  checkUsername(username: string): Observable<ApiResponse<UsernameAvailability>> {
    return this.http.get<ApiResponse<UsernameAvailability>>(`${this.base}/auth/check-username`, {
      params: new HttpParams().set('username', username),
    });
  }

  register(payload: {
    firstName: string;
    lastName: string;
    username: string;
    email: string;
    phone: string;
    password: string;
  }): Observable<ApiResponse<RegistrationResponse>> {
    return this.http.post<ApiResponse<RegistrationResponse>>(`${this.base}/auth/register`, payload);
  }

  verifyEmail(payload: { email: string; code: string }): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(`${this.base}/auth/verify-email`, payload);
  }

  resendVerification(email: string): Observable<ApiResponse<void>> {
    return this.http.post<ApiResponse<void>>(`${this.base}/auth/resend-verification`, { email });
  }

  login(payload: { identifier: string; password: string }): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(`${this.base}/auth/login`, payload);
  }

  logout(refreshToken: string): Observable<ApiResponse<void>> {
    return this.http.post<ApiResponse<void>>(`${this.base}/auth/logout`, { refreshToken });
  }

  logoutAll(): Observable<ApiResponse<void>> {
    return this.http.post<ApiResponse<void>>(`${this.base}/auth/logout-all`, {});
  }

  forgotPassword(email: string): Observable<ApiResponse<void>> {
    return this.http.post<ApiResponse<void>>(`${this.base}/auth/forgot-password`, { email });
  }

  resetPassword(payload: { email: string; code: string; newPassword: string }): Observable<ApiResponse<void>> {
    return this.http.post<ApiResponse<void>>(`${this.base}/auth/reset-password`, payload);
  }

  // User
  getProfile(): Observable<ApiResponse<UserProfile>> {
    return this.http.get<ApiResponse<UserProfile>>(`${this.base}/users/me`);
  }

  updateProfile(payload: {
    firstName: string;
    lastName: string;
    phone: string;
  }): Observable<ApiResponse<UserProfile>> {
    return this.http.put<ApiResponse<UserProfile>>(`${this.base}/users/me`, payload);
  }

  changePassword(payload: { currentPassword: string; newPassword: string }): Observable<ApiResponse<void>> {
    return this.http.patch<ApiResponse<void>>(`${this.base}/users/me/password`, payload);
  }

  // Wallets
  listWallets(): Observable<ApiResponse<Wallet[]>> {
    return this.http.get<ApiResponse<Wallet[]>>(`${this.base}/wallets`);
  }

  lookupWallet(target: string, currency = 'BDT'): Observable<ApiResponse<WalletLookup>> {
    const params = new HttpParams().set('target', target).set('currency', currency);
    return this.http.get<ApiResponse<WalletLookup>>(`${this.base}/wallets/lookup`, { params });
  }

  createWallet(currency: string): Observable<ApiResponse<Wallet>> {
    return this.http.post<ApiResponse<Wallet>>(`${this.base}/wallets`, { currency });
  }

  // Transactions & Ledger
  getQuote(amount: number, currency: string): Observable<ApiResponse<TransferQuote>> {
    const params = new HttpParams().set('amount', amount).set('currency', currency);
    return this.http.get<ApiResponse<TransferQuote>>(`${this.base}/transactions/quote`, { params });
  }

  deposit(payload: {
    walletNumber: string;
    amount: number;
    idempotencyKey: string;
    description: string;
  }): Observable<ApiResponse<WalletTransaction>> {
    return this.http.post<ApiResponse<WalletTransaction>>(`${this.base}/transactions/deposit`, payload);
  }

  withdraw(payload: {
    walletNumber: string;
    amount: number;
    idempotencyKey: string;
    description: string;
  }): Observable<ApiResponse<WalletTransaction>> {
    return this.http.post<ApiResponse<WalletTransaction>>(`${this.base}/transactions/withdraw`, payload);
  }

  transfer(payload: {
    fromWalletNumber: string;
    toWalletNumber: string;
    amount: number;
    idempotencyKey: string;
    description: string;
  }): Observable<ApiResponse<WalletTransaction>> {
    return this.http.post<ApiResponse<WalletTransaction>>(`${this.base}/transactions/transfer`, payload);
  }

  getWalletTransactions(walletNumber: string, page = 0, size = 12): Observable<ApiResponse<PageResponse<WalletTransaction>>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ApiResponse<PageResponse<WalletTransaction>>>(
      `${this.base}/transactions/wallet/${encodeURIComponent(walletNumber)}`,
      { params }
    );
  }

  getWalletLedger(walletNumber: string, page = 0, size = 15): Observable<ApiResponse<PageResponse<LedgerEntry>>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ApiResponse<PageResponse<LedgerEntry>>>(
      `${this.base}/transactions/wallet/${encodeURIComponent(walletNumber)}/ledger`,
      { params }
    );
  }

  getTransactionByRef(referenceId: string): Observable<ApiResponse<WalletTransaction>> {
    return this.http.get<ApiResponse<WalletTransaction>>(
      `${this.base}/transactions/${encodeURIComponent(referenceId)}`
    );
  }

  getReceipt(referenceId: string): Observable<ApiResponse<TransactionReceipt>> {
    return this.http.get<ApiResponse<TransactionReceipt>>(
      `${this.base}/transactions/${encodeURIComponent(referenceId)}/receipt`
    );
  }

  // Beneficiaries
  listBeneficiaries(): Observable<ApiResponse<Beneficiary[]>> {
    return this.http.get<ApiResponse<Beneficiary[]>>(`${this.base}/beneficiaries`);
  }

  addBeneficiary(payload: { walletNumber: string; nickname: string }): Observable<ApiResponse<Beneficiary>> {
    return this.http.post<ApiResponse<Beneficiary>>(`${this.base}/beneficiaries`, payload);
  }

  updateBeneficiary(id: number, nickname: string): Observable<ApiResponse<Beneficiary>> {
    return this.http.put<ApiResponse<Beneficiary>>(`${this.base}/beneficiaries/${id}`, { nickname });
  }

  removeBeneficiary(id: number): Observable<ApiResponse<void>> {
    return this.http.delete<ApiResponse<void>>(`${this.base}/beneficiaries/${id}`);
  }

  // Notifications
  listNotifications(page = 0, size = 15): Observable<ApiResponse<PageResponse<AppNotification>>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<ApiResponse<PageResponse<AppNotification>>>(`${this.base}/notifications`, { params });
  }

  getUnreadCount(): Observable<ApiResponse<UnreadCount>> {
    return this.http.get<ApiResponse<UnreadCount>>(`${this.base}/notifications/unread-count`);
  }

  markNotificationRead(id: number): Observable<ApiResponse<AppNotification>> {
    return this.http.patch<ApiResponse<AppNotification>>(`${this.base}/notifications/${id}/read`, {});
  }

  markAllNotificationsRead(): Observable<ApiResponse<void>> {
    return this.http.patch<ApiResponse<void>>(`${this.base}/notifications/read-all`, {});
  }

  // Admin
  adminCashIn(payload: {
    target: string;
    currency: string;
    amount: number;
    idempotencyKey: string;
    description: string;
  }): Observable<ApiResponse<WalletTransaction>> {
    return this.http.post<ApiResponse<WalletTransaction>>(`${this.base}/admin/cash-in`, payload);
  }

  adminUpdateRole(payload: { target: string; role: UserRole }): Observable<ApiResponse<UserProfile>> {
    return this.http.patch<ApiResponse<UserProfile>>(`${this.base}/admin/users/role`, payload);
  }

  adminFreezeWallet(walletNumber: string): Observable<ApiResponse<Wallet>> {
    return this.http.patch<ApiResponse<Wallet>>(
      `${this.base}/admin/wallets/${encodeURIComponent(walletNumber)}/freeze`,
      {}
    );
  }

  adminUnfreezeWallet(walletNumber: string): Observable<ApiResponse<Wallet>> {
    return this.http.patch<ApiResponse<Wallet>>(
      `${this.base}/admin/wallets/${encodeURIComponent(walletNumber)}/unfreeze`,
      {}
    );
  }

  adminReverseTransaction(referenceId: string): Observable<ApiResponse<WalletTransaction>> {
    return this.http.post<ApiResponse<WalletTransaction>>(
      `${this.base}/admin/transactions/${encodeURIComponent(referenceId)}/reverse`,
      {}
    );
  }
}
