import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, Gavel, X } from 'lucide-react';
import { PUBLIC_ROUTES } from '../lib/nav';
import { cn } from '../lib/format';
import { Badge } from './ui';

export function JudgeHub() {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'j' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const groups = PUBLIC_ROUTES.reduce<Record<string, typeof PUBLIC_ROUTES>>((acc, r) => {
    (acc[r.group] ??= []).push(r);
    return acc;
  }, {});

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'fixed bottom-4 left-4 z-[80] flex items-center gap-2 rounded-full border border-line bg-navy-850/95 py-1.5 pl-2.5 pr-3.5 text-2xs font-medium text-ink-dim shadow-pop backdrop-blur transition-colors hover:border-accent/50 hover:text-ink',
          open && 'border-accent/50 text-ink',
        )}
        aria-expanded={open}
        aria-label="Open Judge Hub"
      >
        <Gavel className="h-3.5 w-3.5 text-accent" />
        Judge Hub
        <span className="rounded bg-navy-700 px-1 text-[0.5625rem] text-ink-faint">13 routes</span>
      </button>

      {open ? (
        <div className="fixed bottom-14 left-4 z-[80] w-[min(92vw,23rem)] overflow-hidden rounded-xl border border-line bg-navy-850 shadow-pop animate-fade-up">
          <div className="flex items-start justify-between gap-2 border-b border-line px-3 py-2.5">
            <div>
              <p className="text-xs font-semibold text-ink">Judge Hub</p>
              <p className="mt-0.5 text-2xs leading-relaxed text-ink-faint">
                Every route is directly reachable without a login wall. Public pages show synthetic data only.
              </p>
            </div>
            <button onClick={() => setOpen(false)} className="rounded p-1 text-ink-faint hover:text-ink" aria-label="Close Judge Hub">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-2">
            {Object.entries(groups).map(([group, routes]) => (
              <div key={group} className="mb-2">
                <p className="label px-1 pb-1">{group}</p>
                <ul className="space-y-0.5">
                  {routes.map((r) => (
                    <li key={r.to}>
                      <Link
                        to={r.to}
                        onClick={() => setOpen(false)}
                        className={cn(
                          'group flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors',
                          location.pathname === r.to ? 'bg-accent/10' : 'hover:bg-navy-800',
                        )}
                      >
                        <r.icon className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', location.pathname === r.to ? 'text-accent' : 'text-ink-faint')} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className={cn('text-xs font-medium', location.pathname === r.to ? 'text-accent-light' : 'text-ink-dim')}>{r.label}</span>
                            <span className="mono text-[0.5625rem] text-ink-faint">{r.to}</span>
                            {location.pathname === r.to ? <Badge tone="accent">here</Badge> : null}
                          </span>
                          <span className="mt-0.5 block text-2xs leading-relaxed text-ink-faint">{r.desc}</span>
                        </span>
                        <ArrowUpRight className="mt-0.5 h-3 w-3 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-3 py-2 text-2xs text-ink-faint">
            Shortcut: <span className="kbd">Ctrl</span> <span className="kbd">Shift</span> <span className="kbd">J</span>
          </div>
        </div>
      ) : null}
    </>
  );
}
