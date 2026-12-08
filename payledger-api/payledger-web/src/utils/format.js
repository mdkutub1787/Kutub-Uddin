export const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

export function sanitizeBdPhoneInput(value) {
  return String(value ?? '').replace(/\D/g, '').slice(0, 11);
}

export function isValidBdPhone(value) {
  return BD_PHONE_REGEX.test(String(value ?? '').trim());
}

export function formatMoney(amount, currency = 'BDT') {
  const num = Number(amount ?? 0);
  const formatted = num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${currency}`;
}

export function formatDateTime(value) {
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

export function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function statusBadgeClass(status) {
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
