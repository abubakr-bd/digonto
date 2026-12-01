export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function formatDate(value?: string | null, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', ...opts });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function relativeTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return '—';
  const diff = d - Date.now();
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60000);
  const hours = Math.round(abs / 3600000);
  const days = Math.round(abs / 86400000);
  const label = mins < 60 ? `${mins}m` : hours < 24 ? `${hours}h` : days < 30 ? `${days}d` : `${Math.round(days / 30)}mo`;
  return diff >= 0 ? `in ${label}` : `${label} ago`;
}

export function daysUntil(value?: string | null): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return null;
  return Math.ceil((t - Date.now()) / 86_400_000);
}

export function initials(name?: string | null): string {
  if (!name) return 'DG';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function bytes(n?: number | null): string {
  if (!n) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function titleCase(value?: string | null): string {
  if (!value) return '—';
  return value
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export type Tone = 'neutral' | 'info' | 'success' | 'warn' | 'danger' | 'accent';

export function caseStatusTone(status: string): Tone {
  switch (status) {
    case 'COMPLETED': return 'success';
    case 'ACTION_REQUIRED':
    case 'WAITING_FOR_DOCUMENTS': return 'warn';
    case 'READY_FOR_REVIEW':
    case 'UNDER_REVIEW':
    case 'SUBMITTED': return 'accent';
    case 'ON_HOLD': return 'neutral';
    case 'NOT_STARTED': return 'neutral';
    default: return 'info';
  }
}

export function applicationStatusTone(status: string): Tone {
  switch (status) {
    case 'OFFER_RECEIVED': return 'success';
    case 'INTERVIEW':
    case 'SCREENING': return 'accent';
    case 'REJECTED':
    case 'WITHDRAWN': return 'danger';
    case 'APPLIED': return 'info';
    default: return 'neutral';
  }
}

export function priorityTone(p: string): Tone {
  switch (p) {
    case 'critical': return 'danger';
    case 'high': return 'warn';
    case 'medium': return 'info';
    default: return 'neutral';
  }
}

export function toDateInput(value?: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}
