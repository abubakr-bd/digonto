import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, ChevronRight, CircleDashed, Eye, FileText,
  Gavel, KeyRound, Lock, Scale, ShieldCheck, UserCog, Users,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, CardHeader, Table, Td, Th } from '../../components/ui';
import { useApiQuery } from '../../lib/hooks';
import { relativeTime, titleCase } from '../../lib/format';

const DECISIONS: Array<[string, string, string, string]> = [
  ['Update CV summary', 'Career agent proposes', 'Record owner', 'approval + audit'],
  ['Share application with employer', 'Immigrant', 'Record owner (consent)', 'approval + audit'],
  ['Send referral to service', 'Case worker / assistant', 'Organization admin', 'approval + audit'],
  ['Submit a case package', 'Professional drafts', 'Immigrant + professional policy', 'approval + audit'],
  ['Change a user role', 'Platform admin', 'Platform admin', 'audit'],
  ['Verify a knowledge source', 'Platform admin', 'Platform admin', 'audit'],
  ['Delete an account', 'Record owner', 'Record owner', 'audit + session revoke'],
];

export default function AdminGovernance() {
  const audit = useApiQuery<any[]>(['public-audit', 'governance'], '/audit/public');

  return (
    <div>
      <PublicHero
        eyebrow="Governance · Public-safe overview"
        title="Who decides what, and what gets recorded."
        description="This page describes the governance model without exposing private case data. It is intentionally separate from the authenticated admin console at /app/admin."
      >
        <Link to="/demo-admin" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Open admin demo <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/security" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Security model
        </Link>
      </PublicHero>

      <Section
        eyebrow="Roles"
        title="Six roles with bounded authority"
        description="No role is a master key. The highest platform role administers the platform; it does not automatically read private case content."
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[
            { icon: Users, role: 'Immigrant', body: 'Owns their records and approvals. Controls memory, exports and account deletion. Can share an application with an employer.' },
            { icon: Gavel, role: 'Authorized Professional', body: 'Reads and writes assigned cases. Adds shared or internal notes. Cannot browse unassigned clients.' },
            { icon: Users, role: 'Nonprofit Case Worker', body: 'Coordinates referrals, services and events within their organization. Referral approvals are organization-scoped.' },
            { icon: Eye, role: 'Recruiter / Employer', body: 'Sees only applications a candidate explicitly shared, with consent timestamp. Contact details are withheld by design.' },
            { icon: ShieldCheck, role: 'Organization Admin', body: 'Organization-wide audit, knowledge sources and referral approvals. Cannot change platform roles.' },
            { icon: UserCog, role: 'Platform Admin', body: 'Platform metrics, user role administration, source verification and audit. Private case access is not granted by role.' },
          ].map((r) => (
            <Card key={r.role} className="p-4">
              <r.icon className="h-4 w-4 text-accent" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink">{r.role}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{r.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Decision rights"
        title="Consequential actions have an explicit approver"
        description="The proposer and the approver are separate wherever the action affects another person or leaves the platform."
      >
        <Card>
          <Table>
            <thead><tr><Th>Action</Th><Th>Proposed by</Th><Th>Approved by</Th><Th>Record</Th></tr></thead>
            <tbody>
              {DECISIONS.map(([action, by, approver, record]) => (
                <tr key={action}>
                  <Td><span className="text-xs text-ink-dim">{action}</span></Td>
                  <Td><span className="text-2xs">{by}</span></Td>
                  <Td><span className="text-2xs">{approver}</span></Td>
                  <Td><span className="mono text-2xs text-ink-faint">{record}</span></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </Section>

      <Section
        eyebrow="Approval gates"
        title="Where the system stops and waits"
        description="These are working behaviours in the demo, not policy slides."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {[
            { icon: FileText, title: 'CV improvement', body: 'The Career agent creates an approval request with before/after text. The career profile changes only when the owner approves.' },
            { icon: Users, title: 'Application sharing', body: 'Sharing with an employer requires consent. Recruiters can only read applications where consent_at is set.' },
            { icon: BookOpen, title: 'Referral to a service', body: 'A referral request moves to awaiting approval; an organization admin approves or declines it.' },
            { icon: CircleDashed, title: 'Workflow external steps', body: 'Any workflow step with an external or irreversible effect pauses and resumes only after a decision.' },
          ].map((g) => (
            <Card key={g.title} className="p-4">
              <div className="flex items-start gap-2.5">
                <span className="inline-flex rounded-lg border border-warn/25 bg-warn/[0.06] p-1.5 text-warn"><g.icon className="h-3.5 w-3.5" /></span>
                <div>
                  <h3 className="text-sm font-semibold text-ink">{g.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{g.body}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Knowledge governance"
        title="Source, jurisdiction, date — or it does not ship"
        description="Guidance is only useful if the user can check it. The knowledge base is curated and every entry points to an official source."
      >
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { icon: CheckCircle2, title: 'Verification', body: 'Sources carry a verification timestamp. Re-verification is an explicit platform-admin action.' },
            { icon: CircleDashed, title: 'Staleness', body: 'Sources older than 180 days are reported as stale in the admin console.' },
            { icon: Lock, title: 'No invented facts', body: 'Unknown deadlines, amounts or processing times are stated as unknown and referred to the official agency.' },
          ].map((c) => (
            <Card key={c.title} className="p-4">
              <c.icon className="h-4 w-4 text-accent" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink">{c.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{c.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Transparency"
        title="Recent events, public-safe"
        description="The public audit endpoint withholds actor names and private metadata. It is the same event stream used by the admin console, filtered for public display."
        action={<Link to="/audit" className="text-xs text-accent hover:underline">Open searchable audit →</Link>}
      >
        <Card>
          <Table>
            <thead><tr><Th>When</Th><Th>Action</Th><Th>Entity</Th><Th>Actor role</Th></tr></thead>
            <tbody>
              {(audit.data ?? []).slice(0, 8).map((a: any) => (
                <tr key={a.id}>
                  <Td><span className="whitespace-nowrap text-2xs text-ink-faint">{relativeTime(a.createdAt)}</span></Td>
                  <Td><span className="mono text-2xs text-ink-dim">{a.action}</span></Td>
                  <Td><span className="text-2xs text-ink-muted">{a.entityType}{a.entityId ? ` · ${a.entityId}` : ''}</span></Td>
                  <Td><Badge tone="neutral">{titleCase(a.actorRole ?? 'system')}</Badge></Td>
                </tr>
              ))}
              {!audit.data?.length ? <tr><Td className="py-6 text-center text-xs text-ink-muted">Loading public audit events…</Td></tr> : null}
            </tbody>
          </Table>
        </Card>
      </Section>

      <Section
        eyebrow="Incident response"
        title="Designed, not drilled"
        description="The runbook below is design intent. No production incident has occurred or been simulated in this build."
      >
        <div className="grid gap-3 md:grid-cols-4">
          {[
            ['Detect', 'Permission failures, unusual login volume and export spikes would raise alerts.'],
            ['Contain', 'Revoke sessions, disable the account and rotate credentials.'],
            ['Notify', 'Inform affected users and the organization admin with a plain-language summary.'],
            ['Learn', 'Write a post-incident review and add a regression test where possible.'],
          ].map(([title, text], i) => (
            <Card key={title} className="p-4">
              <span className="mono text-2xs text-accent-light">0{i + 1}</span>
              <h3 className="mt-1 text-sm font-semibold text-ink">{title}</h3>
              <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{text}</p>
            </Card>
          ))}
        </div>
        <div className="mt-3 rounded-xl border border-warn/25 bg-warn/[0.05] px-4 py-3 text-xs leading-relaxed text-warn/90">
          Status: PLANNED. There is no on-call rotation, alerting pipeline or incident history because this is a synthetic challenge build.
        </div>
      </Section>

      <Section className="pb-12">
        <Card>
          <CardHeader title="Compliance posture" subtitle="Design alignment, not certification." icon={<Scale className="h-4 w-4" />} />
          <ul className="divide-y divide-line/50">
            {[
              'Data minimisation: only records needed for the journey are stored; password hashes never leave the data layer.',
              'Purpose limitation: records are used for the user’s journey and explicitly scoped organization workflows.',
              'Access and correction: users can export their data, correct memory and request deletion.',
              'Accountability: approvals and consequential actions are auditable.',
              'No sale of personal data and no advertising use.',
              'Not claimed: GDPR/PIPEDA compliance certification, DPIA completion or legal sign-off.',
            ].map((x) => (
              <li key={x} className="flex items-start gap-2 px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
                <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> {x}
              </li>
            ))}
          </ul>
        </Card>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-2xs text-ink-faint">
          <Badge tone="success">Implemented</Badge> approvals, audit, RBAC, exports
          <Badge tone="info">Design intent</Badge> incident response, retention jobs
          <Badge tone="danger">Not claimed</Badge> certification, legal review
          <Link to="/docs" className="ml-auto inline-flex items-center gap-1 text-accent hover:underline">Documentation <ArrowUpRight className="h-3 w-3" /></Link>
        </div>
      </Section>
    </div>
  );
}
