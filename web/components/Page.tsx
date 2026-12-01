import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { cn } from '../lib/format';
import { Button, Skeleton } from './ui';

export function Page({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6 lg:px-8', className)}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line/60 pb-4', className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="label mb-1.5">{eyebrow}</p> : null}
        <h1 className="text-[1.375rem] font-semibold leading-tight tracking-tight text-ink">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[0.8125rem] leading-relaxed text-ink-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function LoadingPane({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <Skeleton className="h-7 w-56" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function ErrorPane({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <div className="rounded-xl border border-danger/30 bg-danger/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">This section could not load</p>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{message}</p>
          {onRetry ? (
            <Button size="sm" variant="outline" className="mt-2.5" onClick={onRetry} icon={<RefreshCw className="h-3 w-3" />}>
              Retry
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function InfoNote({
  children,
  tone = 'neutral',
  title,
  icon,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'warn' | 'info' | 'accent';
  title?: string;
  icon?: React.ReactNode;
}) {
  const tones = {
    neutral: 'border-line bg-navy-850 text-ink-muted',
    warn: 'border-warn/30 bg-warn/[0.06] text-warn/90',
    info: 'border-sky-400/25 bg-sky-400/[0.05] text-sky-200/90',
    accent: 'border-accent/25 bg-accent/[0.05] text-accent-light/90',
  }[tone];
  return (
    <div className={cn('rounded-lg border px-3 py-2.5 text-xs leading-relaxed', tones)}>
      <div className="flex items-start gap-2">
        {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
        <div className="min-w-0">
          {title ? <p className="mb-0.5 text-xs font-semibold text-ink">{title}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}

export function Grid({ children, cols = 2, className }: { children: React.ReactNode; cols?: 1 | 2 | 3 | 4; className?: string }) {
  const map = { 1: 'grid-cols-1', 2: 'grid-cols-1 md:grid-cols-2', 3: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3', 4: 'grid-cols-2 lg:grid-cols-4' };
  return <div className={cn('grid gap-3', map[cols], className)}>{children}</div>;
}

export function KeyValue({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 py-1.5', className)}>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="text-right text-xs font-medium text-ink-dim">{value}</dd>
    </div>
  );
}

export function StatusDot({ tone = 'neutral' }: { tone?: 'neutral' | 'ok' | 'warn' | 'danger' | 'accent' }) {
  const map = { neutral: 'bg-ink-faint', ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger', accent: 'bg-accent' };
  return <span className={cn('inline-block h-1.5 w-1.5 rounded-full', map[tone])} />;
}
