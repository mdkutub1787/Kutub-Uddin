# PayLedger API

Production-style FinTech Wallet & Double-Entry Ledger REST API built with **Spring Boot 4.2**, **Java 17**, **Spring Security (JWT + Refresh Token Rotation)**, **Spring Data JPA**, and **Flyway** on **MySQL / MariaDB (XAMPP)**.

---

## Architecture (Package-by-Feature)

```text
com.kutub.payledger
├── admin/         # Admin wallet freeze/unfreeze & transaction reversal
├── auth/          # Registration, Email OTP verification, Login, Refresh Token rotation, Logout, Password Reset
├── beneficiary/   # Saved transfer recipients management
├── common/        # ApiResponse, PageResponse, BaseAuditedEntity, GlobalExceptionHandler, TokenHashUtil
├── config/        # Stateless JWT Security & CORS configuration
├── ledger/        # Deposit, Withdraw, P2P Transfer, Quote, Digital Receipt, Double-Entry Ledger
├── notification/  # In-app financial activity notifications
├── security/      # JwtService, JwtAuthenticationFilter, AppUserDetails
├── user/          # AppUser entity, profile view/update, change password
└── wallet/        # Wallet creation/management, optimistic + pessimistic locking
```

---

## Core Engineering Highlights

- **Double-Entry Ledger (`ledger_entries`):** Every deposit, withdrawal, P2P transfer, and reversal writes immutable `DEBIT` / `CREDIT` audit entries with `balance_after`.
- **Deadlock-Free Concurrency:** Transfers lock wallets via `PESSIMISTIC_WRITE` in ascending wallet ID order + `@Version` optimistic locking.
- **Idempotency Protection:** `idempotencyKey` prevents duplicate charges on network retries and rejects mismatched payloads with `409 Conflict`.
- **Full Auth Lifecycle:**
  - Email verification via **SHA-256 hashed 6-digit OTP** (10-min expiry, max 5 attempts, 60-sec resend cooldown).
  - Short-lived JWT Access Token (15 min) + opaque **SHA-256 hashed Refresh Token** (7 days) with **token rotation and reuse detection**.
  - Forgot password, OTP password reset, change password, and logout/logout-all-devices (revoking active refresh tokens).
- **Post-Commit Email & SMS Alerts:** `@TransactionalEventListener(AFTER_COMMIT)` + `@Async` dispatches HTML Email and SMS alerts immediately after deposit, withdrawal, transfer, or reversal commits.

---

## Quick Start (XAMPP MySQL / MariaDB)

1. Start **MySQL** in XAMPP and create database **`payledger_db`** (`utf8mb4_unicode_ci`) in `http://localhost/phpmyadmin`.
2. *(Optional for real emails)* Set `app.mail.enabled=true` and provide `MAIL_USERNAME` / `MAIL_PASSWORD` (Gmail App Password) in environment variables. When `app.mail.enabled=false`, OTP codes are printed in the application console.
3. Run `PayledgerApiApplication` (or `./mvnw spring-boot:run`). Flyway automatically runs SQL migrations on startup.

---

## API Overview

| Group | Method & Path | Auth | Purpose |
|---|---|---|---|
| Auth | `GET /api/auth/check-username?username=...` | Public | Check username availability |
| Auth | `POST /api/auth/register` | Public | Register (`firstName`, `lastName`, `username`, `email`, `phone`, `password`) + send OTP |
| Auth | `POST /api/auth/verify-email` | Public | Confirm 6-digit OTP & receive JWT + Refresh Token |
| Auth | `POST /api/auth/resend-verification` | Public | Resend verification OTP (60s cooldown) |
| Auth | `POST /api/auth/login` | Public | Login with email or username (requires verified email) |
| Auth | `POST /api/auth/refresh` | Public | Rotate refresh token & issue new access token |
| Auth | `POST /api/auth/logout` | Public | Revoke refresh token |
| Auth | `POST /api/auth/logout-all` | Bearer | Revoke all active refresh tokens |
| Auth | `POST /api/auth/forgot-password` | Public | Send password reset OTP |
| Auth | `POST /api/auth/reset-password` | Public | Reset password & revoke active sessions |
| User | `GET /api/users/me` | Bearer | Current user profile |
| User | `PUT /api/users/me` | Bearer | Update `firstName`, `lastName`, and `phone` |
| User | `PATCH /api/users/me/password` | Bearer | Change password & revoke active sessions |
| Wallet | `POST /api/wallets` | Bearer | Create additional currency wallet |
| Wallet | `GET /api/wallets` | Bearer | List user wallets |
| Wallet | `GET /api/wallets/{walletNumber}` | Bearer | Wallet details |
| Ledger | `GET /api/transactions/quote` | Bearer | Preview transfer amount & fee breakdown |
| Ledger | `POST /api/transactions/deposit` | Bearer | Deposit funds |
| Ledger | `POST /api/transactions/withdraw` | Bearer | Withdraw funds |
| Ledger | `POST /api/transactions/transfer` | Bearer | P2P wallet transfer (by wallet number, phone, or username) |
| Ledger | `GET /api/transactions/wallet/{walletNumber}` | Bearer | Wallet transactions (paginated) |
| Ledger | `GET /api/transactions/wallet/{walletNumber}/ledger` | Bearer | Double-entry ledger statement |
| Ledger | `GET /api/transactions/{referenceId}` | Bearer | Transaction details |
| Ledger | `GET /api/transactions/{referenceId}/receipt` | Bearer | Digital transaction receipt with ledger entries |
| Beneficiary | `GET /api/beneficiaries` | Bearer | List saved transfer recipients |
| Beneficiary | `POST /api/beneficiaries` | Bearer | Save recipient wallet with nickname |
| Beneficiary | `PUT /api/beneficiaries/{id}` | Bearer | Update recipient nickname |
| Beneficiary | `DELETE /api/beneficiaries/{id}` | Bearer | Remove saved recipient |
| Notification | `GET /api/notifications` | Bearer | List notifications (paginated) |
| Notification | `GET /api/notifications/unread-count` | Bearer | Unread notification count |
| Notification | `PATCH /api/notifications/{id}/read` | Bearer | Mark notification as read |
| Notification | `PATCH /api/notifications/read-all` | Bearer | Mark all notifications as read |
| Admin | `PATCH /api/admin/wallets/{walletNumber}/freeze` | ADMIN | Freeze wallet |
| Admin | `PATCH /api/admin/wallets/{walletNumber}/unfreeze` | ADMIN | Unfreeze wallet |
| Admin | `POST /api/admin/transactions/{referenceId}/reverse` | ADMIN | Compensating double-entry reversal |
