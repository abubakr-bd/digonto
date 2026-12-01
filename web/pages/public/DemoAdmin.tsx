import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, Bot, Building2, CheckCircle2, Database,
  FileText, FolderOpen, Gavel, KeyRound, LayoutDashboard, Lock, ShieldCheck, UserCog, Users, Workflow,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, CardHeader, KpiTile, Table, Td, Th } from '../../components/ui';
import { useApiQuery } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { formatDate, relativeTime, titleCase } from '../../lib/format';

export default function DemoAdmin() {
  const { user } = useSession();
  const overview = useApiQuery<any>(['admin-overview'], '/admin/overview');
  const audit = useApiQuery<any[]>(['admin-audit', 'demo-admin'], '/admin/audit', { limit: '8' });
  const sources = useApiQuery<any[]>(['admin-sources'], '/admin/sources');

  const d = overview.data;

  return (
    <div>
      <PublicHero
        eyebrow="Guided demo · Platform admin persona"
        title="Governance is a product surface, not an afterthought."
        description="This view is signed in as Samira Chowdhury, a synthetic Platform Admin. It shows aggregate operational data, role administration, source verification and the audit trail — without exposing private case content."
        aside={
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/30 bg-accent/10 text-sm font-semibold text-accent-light">SC</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user?.fullName ?? 'Samira Chowdhury'}</p>
                <p className="truncate text-2xs text-ink-faint">{user?.email ?? 'admin@demo.digonto.app'}</p>
              </div>
              <Badge tone="accent" className="ml-auto">Platform Admin</Badge>
            </div>
            <div className="mt-3 space-y-1.5 border-t border-line/60 pt-2.5 text-2xs">
              <div className="flex items-center justify-between"><span className="text-ink-faint">Organization</span><span className="text-ink-dim">{user?.orgName ?? 'Digonto Platform Operations'}</span></div>
              <div className="flex items-center justify-between"><span className="text-ink-faint">Scope</span><span className="text-ink-dim">Platform-wide synthetic data</span></div>
              <div className="flex items-center justify-between"><span className="text-ink-faint">Private case access</span><span className="text-warn">Not granted by role</span></div>
              <div className="flex items-center justify-between"><span className="text-ink-faint">Audit logging</span><span className="text-ok">Enabled</span></div>
            </div>
            <Link to="/app/admin" className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-accent text-xs font-semibold text-navy-950 hover:bg-accent-light">
              <LayoutDashboard className="h-3.5 w-3.5" /> Open admin console
            </Link>
          </Card>
        }
      >
        <Link to="/app/admin" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Open the console <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/admin" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Public governance overview
        </Link>
      </PublicHero>

      <div className="border-b border-line/70 bg-navy-900/50">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 px-4 py-4 sm:px-6 lg:grid-cols-4">
          <KpiTile label="Profiles" value={d?.users ?? '—'} sub={d ? `${d.organizations} organizations` : 'loading'} icon={<Users className="h-4 w-4" />} tone="accent" />
          <KpiTile label="Cases" value={d?.cases ?? '—'} sub={d ? `${d.documents} documents` : 'loading'} icon={<FolderOpen className="h-4 w-4" />} tone="info" />
          <KpiTile label="Agent runs" value={d?.agentRuns ?? '—'} sub={d ? `${d.workflowRuns} workflow runs` : 'loading'} icon={<Bot className="h-4 w-4" />} tone="success" />
          <KpiTile label="Audit events" value={d?.auditEvents ?? '—'} sub={d ? `${d.pendingApprovals} pending approvals` : 'loading'} icon={<Gavel className="h-4 w-4" />} tone="warn" />
        </div>
      </div>

      <Section
        eyebrow="What an admin can do"
        title="Four controls that keep the system accountable"
        description="These are working endpoints in the demo, each enforcing a role check on the server and writing an audit event."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { icon: UserCog, title: 'Administer roles', body: 'Change a user’s role from the user table. A platform admin cannot remove their own admin role, and every change is audited.', href: '/app/admin', cta: 'Users tab' },
            { icon: BookOpen, title: 'Verify knowledge sources', body: 'Re-verify an official source. Verification timestamps propagate to every document from that source, and stale sources are surfaced.', href: '/app/admin', cta: 'Sources tab' },
            { icon: Gavel, title: 'Search the audit log', body: 'Filter by action, entity, actor or role. Metadata shows what changed without exposing private document content.', href: '/audit', cta: 'Public audit view' },
            { icon: Workflow, title: 'Watch operational load', body: 'Aggregate counts for cases, documents, agent executions and workflow runs are computed from the shared API — not hard-coded.', href: '/app/admin', cta: 'Overview tab' },
          ].map((c) => (
            <Card key={c.title} className="flex flex-col p-4">
              <div className="flex items-start gap-2.5">
                <span className="inline-flex rounded-lg border border-accent/25 bg-accent/10 p-1.5 text-accent"><c.icon className="h-3.5 w-3.5" /></span>
                <div>
                  <h3 className="text-sm font-semibold text-ink">{c.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{c.body}</p>
                </div>
              </div>
              <Link to={c.href} className="mt-2.5 inline-flex items-center gap-1 text-2xs font-medium text-accent hover:underline">
                {c.cta} <ArrowUpRight className="h-3 w-3" />
              </Link>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Live from the demo API"
        title="Recent audit events"
        description="The table below is fetched from /admin/audit with the platform-admin session. It is the same data judges can inspect on the public audit route, minus actor names."
        action={<Link to="/audit" className="text-xs text-accent hover:underline">Open full audit trail →</Link>}
      >
        <Card>
          <Table>
            <thead>
              <tr><Th>When</Th><Th>Action</Th><Th>Entity</Th><Th>Actor role</Th></tr>
            </thead>
            <tbody>
              {(audit.data ?? []).map((a: any) => (
                <tr key={a.id}>
                  <Td><span className="whitespace-nowrap text-2xs text-ink-faint">{relativeTime(a.created_at)}</span></Td>
                  <Td><span className="mono text-2xs text-ink-dim">{a.action}</span></Td>
                  <Td><span className="text-2xs text-ink-muted">{a.entity_type}{a.entity_id ? ` · ${a.entity_id}` : ''}</span></Td>
                  <Td><Badge tone="neutral">{titleCase(a.actor_role ?? 'system')}</Badge></Td>
                </tr>
              ))}
              {!audit.data?.length ? (
                <tr><Td className="py-6 text-center text-xs text-ink-muted">Loading audit events…</Td></tr>
              ) : null}
            </tbody>
          </Table>
        </Card>
      </Section>

      <Section
        eyebrow="Knowledge governance"
        title="Every source has a publisher, jurisdiction and verification date"
        description="The demo ships a curated knowledge base of official sources. Verification is an explicit admin action; stale sources are reported."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {(sources.data ?? []).slice(0, 6).map((s: any) => (
            <Card key={s.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{s.name}</p>
                  <p className="mt-0.5 text-2xs text-ink-faint">{s.publisher} · {s.jurisdiction}</p>
                </div>
                <Badge tone={s.status === 'active' ? 'success' : 'neutral'}>{s.status}</Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-2xs text-ink-faint">
                <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" /> {s.documents} documents</span>
                <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> verified {formatDate(s.verified_at)}</span>
                <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">official site</a>
              </div>
            </Card>
          ))}
          {!sources.data?.length ? <Card className="p-4 text-xs text-ink-muted">Loading knowledge sources…</Card> : null}
        </div>
      </Section>

      <Section
        eyebrow="Guardrails"
        title="What this role deliberately cannot do"
        description="Administration is not a master key. The demo keeps privacy boundaries even for the highest platform role."
      >
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { icon: Lock, title: 'Read private case content', body: 'The platform admin role does not grant case-read access. Case access comes from ownership or assignment.' },
            { icon: KeyRound, title: 'Bypass approval gates', body: 'Approvals belong to the record owner or an organization admin in the same organization. Platform admin can decide only where explicitly permitted.' },
            { icon: Database, title: 'See raw credentials', body: 'Password hashes never leave the database layer, and exports strip them before download.' },
          ].map((g) => (
            <Card key={g.title} className="p-4">
              <span className="inline-flex rounded-lg border border-warn/25 bg-warn/[0.06] p-2 text-warn"><g.icon className="h-4 w-4" /></span>
              <h3 className="mt-2 text-sm font-semibold text-ink">{g.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{g.body}</p>
            </Card>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line/70 bg-navy-900 px-4 py-3 text-2xs text-ink-faint">
          <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" /> {d?.organizations ?? '—'} organizations</span>
          <span className="inline-flex items-center gap-1"><Activity className="h-3 w-3" /> {d?.conversations ?? '—'} AI conversations</span>
          <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Runtime: {d?.runtime === 'browser' ? 'browser WASM' : 'Node server'}</span>
          <Link to="/security" className="ml-auto inline-flex items-center gap-1 text-accent hover:underline">Security model <ArrowRight className="h-3 w-3" /></Link>
        </div>
      </Section>
    </div>
  );
}
