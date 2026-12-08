export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors: Record<string, string> | null;
  timestamp: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export type UserRole = 'USER' | 'AGENT' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
export type WalletStatus = 'ACTIVE' | 'FROZEN' | 'CLOSED';
export type TransactionType = 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'REVERSAL';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';
export type EntryType = 'DEBIT' | 'CREDIT';

export interface UserProfile {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  emailVerified: boolean;
  createdAt: string;
}

export interface Wallet {
  id: number;
  walletNumber: string;
  currency: string;
  balance: number;
  status: WalletStatus;
  createdAt: string;
}

export interface WalletLookup {
  walletNumber: string;
  ownerName: string;
  phone: string;
  currency: string;
  status: WalletStatus;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: UserProfile;
  wallet: Wallet | null;
}

export interface RegistrationResponse {
  accessToken: string | null;
  tokenType: string;
  expiresInMs: number;
  verificationRequired: boolean;
  user: UserProfile;
  wallet: Wallet | null;
}

export interface UsernameAvailability {
  username: string;
  available: boolean;
}

export interface TransferQuote {
  currency: string;
  transferAmount: number;
  feeRatePercent: number;
  feeAmount: number;
  totalDebitAmount: number;
  recipientReceivesAmount: number;
}

export interface WalletTransaction {
  referenceId: string;
  idempotencyKey: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: number;
  currency: string;
  sourceWalletNumber: string | null;
  destinationWalletNumber: string | null;
  description: string | null;
  createdAt: string;
}

export interface LedgerEntry {
  id: number;
  transactionReferenceId: string;
  walletNumber: string;
  entryType: EntryType;
  amount: number;
  balanceAfter: number;
  createdAt: string;
}

export interface TransactionReceipt {
  referenceId: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: number;
  currency: string;
  sourceWalletNumber: string | null;
  sourceOwnerName: string | null;
  destinationWalletNumber: string | null;
  destinationOwnerName: string | null;
  description: string | null;
  transactionTimestamp: string;
  ledgerEntries: LedgerEntry[];
}

export interface Beneficiary {
  id: number;
  walletNumber: string;
  nickname: string;
  recipientName: string;
  createdAt: string;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  message: string;
  referenceId: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface UnreadCount {
  unreadCount: number;
}
