import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Eye, Filter, Gavel, Lock, Search, ShieldCheck, SlidersHorizontal, X,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Button, Card, CardHeader, Input, KpiTile, Select, Table, Td, Th } from '../../components/ui';
import { useApiQuery } from '../../lib/hooks';
import { formatDateTime, relativeTime, titleCase } from '../../lib/format';

export default function Audit() {
  const { data, isLoading, error, refetch } = useApiQuery<any[]>(['public-audit'], '/audit/public');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');

  const rows = useMemo(() => {
    const all = data ?? [];
    const n = query.trim().toLowerCase();
    return all.filter((r) => {
      if (role && r.actorRole !== role) return false;
      if (!n) return true;
      return `${r.action} ${r.entityType} ${r.entityId ?? ''} ${r.actorRole ?? ''}`.toLowerCase().includes(n);
    });
  }, [data, query, role]);

  const actions = useMemo(() => new Set((data ?? []).map((r) => r.action)).size, [data]);
  const roles = useMemo(() => Array.from(new Set((data ?? []).map((r) => r.actorRole).filter(Boolean))).sort(), [data]);

  return (
    <div>
      <PublicHero
        eyebrow="Audit trail · Public-safe synthetic events"
        title="Every consequential action leaves a trace."
        description="This is a live view of the demo audit log. Actor names and private metadata are withheld; the action, entity, role and timestamp remain visible. The same stream powers the authenticated admin console."
      >
        <Link to="/demo-admin" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Open admin demo <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/security" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Security model
        </Link>
      </PublicHero>

      <div className="border-b border-line/70 bg-navy-900/50">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 px-4 py-4 sm:px-6 lg:grid-cols-4">
          <KpiTile label="Visible events" value={data?.length ?? '—'} sub="Latest 120" icon={<Gavel className="h-4 w-4" />} tone="accent" />
          <KpiTile label="Distinct actions" value={actions || '—'} sub="Event types" icon={<SlidersHorizontal className="h-4 w-4" />} tone="info" />
          <KpiTile label="Actor roles" value={roles.length || '—'} sub={roles.map((r) => titleCase(r!)).slice(0, 2).join(', ')} icon={<ShieldCheck className="h-4 w-4" />} tone="success" />
          <KpiTile label="Filtered" value={rows.length} sub="Matching current filters" icon={<Filter className="h-4 w-4" />} tone="warn" />
        </div>
      </div>

      <Section
        eyebrow="Search"
        title="Filter by action, entity or role"
        description="The public endpoint returns the latest 120 events. Filtering happens in the browser on that public-safe projection."
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. approval, document, cv.update"
              className="pl-8"
              aria-label="Search audit events"
            />
          </div>
          <div className="w-48">
            <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by actor role">
              <option value="">All roles</option>
              {roles.map((r) => <option key={r} value={r!}>{titleCase(r!)}</option>)}
            </Select>
          </div>
          {query || role ? (
            <Button size="sm" variant="ghost" onClick={() => { setQuery(''); setRole(''); }} icon={<X className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          ) : null}
          <span className="ml-auto text-2xs text-ink-faint">{rows.length} of {data?.length ?? 0} events</span>
        </div>

        <Card className="mt-3">
          {isLoading ? (
            <div className="px-4 py-10 text-center text-xs text-ink-muted">Loading audit events…</div>
          ) : error ? (
            <div className="px-4 py-10 text-center text-xs text-danger">
              Could not load the audit trail. <button onClick={() => refetch()} className="underline">Retry</button>
            </div>
          ) : rows.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-ink-muted">No events match the current filters.</div>
          ) : (
            <Table>
              <thead>
                <tr><Th>When</Th><Th>Action</Th><Th>Entity</Th><Th>Actor role</Th><Th>Metadata</Th></tr>
              </thead>
              <tbody>
                {rows.map((a: any) => (
                  <tr key={a.id}>
                    <Td>
                      <span className="block whitespace-nowrap text-2xs text-ink-dim">{relativeTime(a.createdAt)}</span>
                      <span className="block whitespace-nowrap text-2xs text-ink-faint">{formatDateTime(a.createdAt)}</span>
                    </Td>
                    <Td><span className="mono text-2xs text-accent-light">{a.action}</span></Td>
                    <Td>
                      <span className="block text-2xs text-ink-muted">{a.entityType}</span>
                      {a.entityId ? <span className="mono block max-w-[12rem] truncate text-2xs text-ink-faint">{a.entityId}</span> : null}
                    </Td>
                    <Td><Badge tone="neutral">{titleCase(a.actorRole ?? 'system')}</Badge></Td>
                    <Td>
                      <span className="mono block max-w-[18rem] truncate text-2xs text-ink-faint" title={JSON.stringify(a.metadata)}>
                        {Object.keys(a.metadata ?? {}).length ? JSON.stringify(a.metadata) : '—'}
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </Section>

      <Section
        eyebrow="Transparency boundary"
        title="What the public view withholds"
        description="Transparency is not the same as dumping private data. The public projection is deliberately narrower than the admin view."
      >
        <div className="grid gap-3 md:grid-cols-3">
          <Card className="p-4">
            <div className="flex items-center gap-2"><Eye className="h-4 w-4 text-ok" /><h3 className="text-sm font-semibold text-ink">Visible</h3></div>
            <ul className="mt-2 space-y-1.5 text-2xs leading-relaxed text-ink-muted">
              {['Action name', 'Entity type and id', 'Actor role (not name)', 'Timestamp', 'Non-sensitive metadata'].map((x) => (
                <li key={x}>· {x}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2"><Lock className="h-4 w-4 text-warn" /><h3 className="text-sm font-semibold text-ink">Withheld</h3></div>
            <ul className="mt-2 space-y-1.5 text-2xs leading-relaxed text-ink-muted">
              {['Actor full name and email', 'Document contents', 'Case notes', 'Free-text metadata that could identify a person', 'Other tenants’ events'].map((x) => (
                <li key={x}>· {x}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2"><Gavel className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Why it matters</h3></div>
            <p className="mt-2 text-2xs leading-relaxed text-ink-muted">
              An audit trail is only trustworthy if it can be inspected without becoming a second privacy leak. The public projection keeps
              accountability visible while withholding identities and content.
            </p>
          </Card>
        </div>
      </Section>

      <Section className="pb-12">
        <Card>
          <CardHeader title="Event coverage" subtitle="Representative actions written by the shared API." icon={<ShieldCheck className="h-4 w-4" />} />
          <div className="flex flex-wrap gap-1.5 p-4">
            {[
              'auth.login', 'auth.logout', 'auth.login_failed', 'case.created', 'case.status_changed', 'document.uploaded',
              'document.reviewed', 'task.created', 'task.completed', 'cv.update', 'application.share', 'referral.requested',
              'approval.decided', 'workflow.started', 'workflow.resumed', 'memory.created', 'memory.deleted', 'export.completed',
              'admin.role_changed', 'admin.source_verified', 'security.forbidden_access',
            ].map((a) => (
              <span key={a} className="mono rounded border border-line/60 bg-navy-900 px-1.5 py-0.5 text-[0.625rem] text-ink-muted">{a}</span>
            ))}
          </div>
          <p className="border-t border-line/60 px-4 py-2.5 text-2xs leading-relaxed text-ink-faint">
            The list is illustrative of the event names used in the demo; not every name appears in every session. All records are synthetic.
          </p>
        </Card>
      </Section>
    </div>
  );
}
