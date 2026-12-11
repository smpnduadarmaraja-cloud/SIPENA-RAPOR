import { ID_REGEX, MAX_LENGTHS } from '../config/constants';

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > MAX_LENGTHS.email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidDocumentId(id: string): boolean {
  return id.length >= 1 && id.length <= MAX_LENGTHS.id && ID_REGEX.test(id);
}

export function makeSafeId(prefix: string, seed?: string): string {
  const base = (seed || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const combined = `${prefix}_${base}`.slice(0, MAX_LENGTHS.id);
  return ID_REGEX.test(combined) ? combined : `${prefix}_${Date.now()}`;
}

export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Kata sandi minimal terdiri dari 8 karakter.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: 'Kata sandi harus mengandung kombinasi huruf dan angka.' };
  }
  return { valid: true };
}

export function formatDateTimeID(input: unknown): string {
  if (!input) return '-';
  let date: Date | null = null;
  if (input instanceof Date) {
    date = input;
  } else if (typeof input === 'object' && input !== null && 'toDate' in input && typeof (input as { toDate: () => Date }).toDate === 'function') {
    date = (input as { toDate: () => Date }).toDate();
  } else if (typeof input === 'string' || typeof input === 'number') {
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
