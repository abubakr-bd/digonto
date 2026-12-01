import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, ShieldCheck, Sparkles, UserCog } from 'lucide-react';
import { useSession } from '../lib/session';
import { Button, Card } from './ui';
import { titleCase } from '../lib/format';

function BootScreen({ label = 'Starting the Digonto runtime…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-accent/40 bg-accent/10">
          <span className="text-lg font-bold text-accent">D</span>
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">Digonto</p>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" /> {label}
          </p>
        </div>
        <p className="max-w-xs text-2xs leading-relaxed text-ink-faint">
          The first load initialises the SQLite demo dataset. On the static build this can take a few seconds.
        </p>
      </div>
    </div>
  );
}

function BootError({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4">
      <Card className="w-full max-w-md p-5">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <div>
            <h1 className="text-sm font-semibold text-ink">The runtime could not start</h1>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{message}</p>
            <Button className="mt-3" size="sm" variant="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => window.location.reload()}>
              Reload
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function PersonaPicker({ error, onRetry }: { error: string; onRetry: () => void }) {
  const { meta, loginDemo } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 px-4 py-10">
      <Card className="w-full max-w-lg p-5">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 rounded-lg border border-accent/30 bg-accent/10 p-1.5 text-accent"><Sparkles className="h-4 w-4" /></span>
          <div className="min-w-0">
            <h1 className="text-base font-semibold text-ink">Choose a demo persona</h1>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Automatic demo sign-in did not complete. Pick a synthetic persona to continue. No real accounts or data are involved.
            </p>
          </div>
        </div>

        <div className="mt-3 rounded-lg border border-warn/30 bg-warn/[0.06] px-3 py-2 text-2xs leading-relaxed text-warn/90">
          {error}
        </div>

        <div className="mt-3 grid gap-1.5">
          {(meta?.demoAccounts ?? []).map((a) => (
            <button
              key={a.persona}
              disabled={Boolean(busy)}
              onClick={async () => {
                setBusy(a.persona);
                try {
                  await loginDemo(a.persona);
                } finally {
                  setBusy(null);
                }
              }}
              className="flex items-center gap-2 rounded-lg border border-line/70 bg-navy-850 px-3 py-2 text-left text-xs text-ink-dim transition-colors hover:border-accent/40 hover:text-ink disabled:opacity-60"
            >
              <UserCog className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{a.label}</span>
                <span className="block truncate text-2xs text-ink-faint">{a.email}</span>
              </span>
              {busy === a.persona ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            </button>
          ))}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-3">
          <span className="inline-flex items-center gap-1 text-2xs text-ink-faint"><ShieldCheck className="h-3 w-3" /> Synthetic records only</span>
          <Button size="sm" variant="outline" onClick={onRetry} icon={<RefreshCw className="h-3.5 w-3.5" />}>Retry auto sign-in</Button>
        </div>
      </Card>
    </div>
  );
}

/**
 * Ensures the workspace has *any* authenticated demo session. Used by /app so the
 * public judge experience has no login wall, while the API still enforces roles.
 */
export function AppSessionGate({ children }: { children: React.ReactNode }) {
  const { ready, bootError, user, loginDemo } = useSession();
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [error, setError] = useState('Automatic demo sign-in failed.');

  useEffect(() => {
    if (!ready) return;
    if (user) return;
    if (state !== 'idle') return;
    setState('loading');
    loginDemo('immigrant')
      .then(() => setState('idle'))
      .catch((e: any) => {
        setError(e?.message ?? 'Automatic demo sign-in failed.');
        setState('failed');
      });
  }, [ready, user, state, loginDemo]);

  if (bootError) return <BootError message={bootError} />;
  if (!ready) return <BootScreen />;
  if (!user && state === 'failed') {
    return (
      <PersonaPicker
        error={error}
        onRetry={() => {
          setState('idle');
        }}
      />
    );
  }
  if (!user) return <BootScreen label="Opening the immigrant demo session…" />;
  return <>{children}</>;
}

/**
 * Ensures a specific demo persona is active. Used by /demo-user and /demo-admin so
 * judges land directly in the correct role without typing credentials.
 */
export function DemoSessionGate({ persona, children }: { persona: string; children: React.ReactNode }) {
  const { ready, bootError, user, loginDemo } = useSession();
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [error, setError] = useState(`Could not start the ${titleCase(persona)} demo session.`);

  useEffect(() => {
    if (!ready) return;
    if (user && user.role === persona) return;
    if (state !== 'idle') return;
    setState('loading');
    loginDemo(persona)
      .then(() => setState('idle'))
      .catch((e: any) => {
        setError(e?.message ?? `Could not start the ${titleCase(persona)} demo session.`);
        setState('failed');
      });
  }, [ready, user, persona, state, loginDemo]);

  if (bootError) return <BootError message={bootError} />;
  if (!ready) return <BootScreen />;
  if (user && user.role === persona) return <>{children}</>;
  if (state === 'failed') {
    return (
      <PersonaPicker
        error={error}
        onRetry={() => {
          setState('idle');
        }}
      />
    );
  }
  return <BootScreen label={`Opening the ${titleCase(persona)} demo session…`} />;
}
