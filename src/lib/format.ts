import type { DealStage } from '../shared/types.ts';

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const usdCompactFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number): string {
  return usdFormatter.format(Number.isFinite(value) ? value : 0);
}

export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '$0';
  if (Math.abs(value) < 1000) return usdFormatter.format(value);
  return usdCompactFormatter.format(value);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return dateStr;
  }
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getStageTextClass(stage: DealStage): string {
  switch (stage) {
    case 'Closed Won':
      return 'text-emerald-700';
    case 'Closed Lost':
      return 'text-rose-700';
    case 'Negotiation':
      return 'text-blue-700';
    case 'Proposal':
      return 'text-amber-700';
    case 'Qualification':
      return 'text-slate-700';
    case 'Prospecting':
    default:
      return 'text-slate-500';
  }
}

export function getStageBarColor(stage: DealStage): string {
  switch (stage) {
    case 'Closed Won':
      return '#059669';
    case 'Negotiation':
      return '#1d4ed8';
    case 'Proposal':
      return '#3b82f6';
    case 'Qualification':
      return '#64748b';
    case 'Prospecting':
      return '#94a3b8';
    case 'Closed Lost':
      return '#cbd5e1';
  }
}

export function isValidHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getInitials(firstName: string, lastName: string): string {
  const a = firstName.trim().charAt(0);
  const b = lastName.trim().charAt(0);
  return `${a}${b}`.toUpperCase() || '?';
}

export function getDefaultCloseDate(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 45);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
