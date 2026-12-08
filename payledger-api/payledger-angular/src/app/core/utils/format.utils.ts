import { HttpErrorResponse } from '@angular/common/http';

export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

export function sanitizeBdPhoneInput(value: string | null | undefined): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 11);
}

export function isValidBdPhone(value: string | null | undefined): boolean {
  return BD_PHONE_REGEX.test(String(value ?? '').trim());
}

export function formatMoney(amount: number | string | null | undefined, currency = 'BDT'): string {
  const num = Number(amount ?? 0);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'COMPLETED':
    case 'ACTIVE':
      return 'badge badge-success';
    case 'PENDING':
      return 'badge badge-warning';
    case 'FAILED':
    case 'REVERSED':
    case 'FROZEN':
    case 'CLOSED':
      return 'badge badge-danger';
    default:
      return 'badge badge-neutral';
  }
}

export function extractApiError(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Cannot connect to backend server (http://localhost:8080). Start payledger-api and try again.';
    }
    const body = err.error as
      | { message?: string; errors?: Record<string, string> | null }
      | null
      | undefined;
    if (body && typeof body === 'object') {
      if (body.errors && typeof body.errors === 'object') {
        const fieldMessages = Object.entries(body.errors)
          .map(([field, msg]) => `${field}: ${msg}`)
          .join(' | ');
        if (fieldMessages) {
          return body.message ? `${body.message} (${fieldMessages})` : fieldMessages;
        }
      }
      if (body.message) return body.message;
    }
    return err.message || fallback;
  }
  if (err instanceof Error) {
    return err.message || fallback;
  }
  return fallback;
}
