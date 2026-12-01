import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ArrowUpRight, ChevronRight, Gavel, Github, Globe2, LayoutDashboard, Menu, ShieldCheck, Sparkles, X,
} from 'lucide-react';
import { PUBLIC_ROUTES } from '../lib/nav';
import { cn } from '../lib/format';
import { useSession } from '../lib/session';
import { Badge } from './ui';

const TOP_LINKS = [
  { to: '/presentation', label: 'Presentation' },
  { to: '/pitchdeck', label: 'Pitch' },
  { to: '/architecture', label: 'Architecture' },
  { to: '/security', label: 'Security' },
  { to: '/docs', label: 'Docs' },
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  const { meta, mode, user } = useSession();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-navy-950">
      <header className="sticky top-0 z-50 border-b border-line/80 bg-navy-950/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Digonto home">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/40 bg-accent/10">
              <span className="text-sm font-bold text-accent">D</span>
            </span>
            <span className="hidden sm:block">
              <span className="block text-[0.9375rem] font-semibold leading-none tracking-tight text-ink">Digonto</span>
              <span className="mt-0.5 block text-2xs text-ink-faint">Immigrant success OS</span>
            </span>
          </Link>

          <nav className="ml-4 hidden items-center gap-0.5 lg:flex" aria-label="Public navigation">
            {TOP_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-2.5 py-1.5 text-xs transition-colors',
                    isActive ? 'bg-navy-800 text-ink' : 'text-ink-muted hover:bg-navy-800/60 hover:text-ink',
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-md border border-line bg-navy-900 px-2 py-1 text-2xs text-ink-faint sm:inline-flex">
              <span className={cn('h-1.5 w-1.5 rounded-full', mode === 'server' ? 'bg-ok' : 'bg-warn')} />
              {mode === 'server' ? 'Node runtime' : 'WASM demo runtime'}
            </span>
            <Link
              to="/app"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-navy-950 transition-colors hover:bg-accent-light"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              {user ? 'Open workspace' : 'Enter demo'}
            </Link>
            <button
              className="rounded-md p-1.5 text-ink-muted hover:bg-navy-800 hover:text-ink lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label="Toggle navigation"
              aria-expanded={open}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {open ? (
          <div className="border-t border-line bg-navy-900 px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1">
              {PUBLIC_ROUTES.map((r) => (
                <Link
                  key={r.to}
                  to={r.to}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1.5 text-xs',
                    location.pathname === r.to ? 'bg-accent/10 text-accent-light' : 'text-ink-muted hover:bg-navy-800',
                  )}
                >
                  <r.icon className="h-3.5 w-3.5" />
                  {r.label}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line bg-navy-950">
        <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
          <div className="grid gap-6 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 text-xs font-bold text-accent">D</span>
                <span className="text-sm font-semibold text-ink">Digonto</span>
              </div>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink-muted">
                Beyond Browsing. Beyond Boundaries. A connected, AI-native operating system for immigrant success — built for the
                ZTL 2026 Challenge 1. Synthetic demo data only.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="warn">AI simulated</Badge>
                <Badge tone="neutral">Synthetic records</Badge>
                <Badge tone="accent">Server-side RBAC</Badge>
              </div>
            </div>
            <div>
              <p className="label mb-2">Judge routes</p>
              <ul className="grid grid-cols-2 gap-1">
                {PUBLIC_ROUTES.slice(0, 10).map((r) => (
                  <li key={r.to}>
                    <Link to={r.to} className="text-2xs text-ink-muted hover:text-accent">{r.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="label mb-2">Trust & delivery</p>
              <ul className="space-y-1.5 text-2xs text-ink-muted">
                <li className="flex items-start gap-1.5"><ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> No legal advice or eligibility decisions.</li>
                <li className="flex items-start gap-1.5"><Globe2 className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> English + Bangla interface support.</li>
                <li className="flex items-start gap-1.5"><Gavel className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> Every consequential action needs approval.</li>
                <li className="flex items-start gap-1.5"><Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> {meta?.aiLabel ?? 'AI engine labelled in the UI.'}</li>
              </ul>
              <div className="mt-3 flex items-center gap-2">
                <a href="https://github.com" target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-2xs text-ink-faint hover:text-ink">
                  <Github className="h-3 w-3" /> Source
                </a>
                <Link to="/prompt" className="inline-flex items-center gap-1 text-2xs text-ink-faint hover:text-ink">
                  Master prompt <ArrowUpRight className="h-2.5 w-2.5" />
                </Link>
              </div>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-4 text-2xs text-ink-faint">
            <span>© 2026 Digonto — ZTL 2026 Challenge 1 entry. Fictional people, organizations and listings.</span>
            <span className="inline-flex items-center gap-1">
              Press <span className="kbd">Ctrl</span><span className="kbd">Shift</span><span className="kbd">J</span> for the Judge Hub
              <ChevronRight className="h-3 w-3" />
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PublicHero({
  eyebrow,
  title,
  description,
  children,
  aside,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description: React.ReactNode;
  children?: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-line/70">
      <div className="absolute inset-0 dot-grid opacity-40" aria-hidden />
      <div className="absolute -left-24 top-0 h-64 w-64 rounded-full bg-accent/10 blur-3xl" aria-hidden />
      <div className="relative mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className={cn('grid items-center gap-8', aside ? 'lg:grid-cols-[1.3fr_1fr]' : '')}>
          <div>
            <p className="label mb-2 text-accent-light">{eyebrow}</p>
            <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">{title}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted">{description}</p>
            {children ? <div className="mt-5 flex flex-wrap items-center gap-2">{children}</div> : null}
          </div>
          {aside}
        </div>
      </div>
    </section>
  );
}

export function Section({
  eyebrow,
  title,
  description,
  children,
  className,
  action,
}: {
  eyebrow?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={cn('mx-auto w-full max-w-6xl px-4 py-8 sm:px-6', className)}>
      {eyebrow || title ? (
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            {eyebrow ? <p className="label mb-1.5 text-accent-light">{eyebrow}</p> : null}
            {title ? <h2 className="text-lg font-semibold tracking-tight text-ink">{title}</h2> : null}
            {description ? <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}
