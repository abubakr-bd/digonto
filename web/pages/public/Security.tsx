import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, Bug, CheckCircle2, ChevronRight, CircleDashed, Eye, FileWarning,
  Fingerprint, Gavel, KeyRound, Lock, Network, ScanEye, ShieldCheck, ShieldQuestion, UserCheck, Users,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, CardHeader, Table, Td, Th } from '../../components/ui';
import { useSession } from '../../lib/session';
import { titleCase } from '../../lib/format';

const ROLES = ['Immigrant', 'Professional', 'Case worker', 'Recruiter', 'Org admin', 'Platform admin'];
const MATRIX: Array<[string, string[]]> = [
  ['Own journey, cases, documents', ['own', 'assigned', 'assigned', 'none', 'org', 'none']],
  ['Case notes (internal)', ['none', 'assigned', 'assigned', 'none', 'org', 'none']],
  ['Job applications', ['own', 'none', 'none', 'consented', 'consented', 'none']],
  ['Referrals & events', ['own', 'none', 'org', 'none', 'org', 'none']],
  ['Knowledge sources', ['read', 'read', 'read', 'read', 'read', 'read']],
  ['Audit log', ['own', 'none', 'none', 'none', 'org', 'all']],
  ['User role administration', ['none', 'none', 'none', 'none', 'none', 'all']],
  ['Approvals', ['own', 'none', 'none', 'none', 'org', 'policy']],
];

const TONE: Record<string, 'success' | 'warn' | 'danger' | 'neutral' | 'accent'> = {
  own: 'success',
  assigned: 'accent',
  org: 'info' as any,
  consented: 'accent',
  read: 'neutral',
  all: 'warn',
  policy: 'warn',
  none: 'danger',
};

export default function Security() {
  const { meta } = useSession();

  return (
    <div>
      <PublicHero
        eyebrow="Security & responsible AI"
        title="High-stakes support requires explicit refusals."
        description="Digonto handles immigration, employment and personal records. The security model is documented as implementation plus design intent — not as a certification or a penetration-test result."
      >
        <Link to="/admin" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Governance overview <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/audit" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Inspect the audit trail
        </Link>
      </PublicHero>

      <Section
        eyebrow="Threat model"
        title="What we defend against"
        description="A pragmatic threat model for a multi-role demo. Each mitigation is either implemented in code or explicitly marked as design intent."
      >
        <Card>
          <Table>
            <thead>
              <tr><Th>Threat</Th><Th>Mitigation</Th><Th>Status</Th></tr>
            </thead>
            <tbody>
              {[
                ['Cross-tenant data access', 'Every protected query filters by ownership, assignment or organization scope. Permission failures are audited.', 'Implemented'],
                ['Privilege escalation', 'Role is read from the server session, never from a request body. Platform admin cannot remove its own admin role.', 'Implemented'],
                ['Session theft / replay', '32-byte tokens, SHA-256 hashed at rest, 12-hour expiry, revocation on logout and account deletion, httpOnly cookie on Node.', 'Implemented'],
                ['Brute-force login', 'Per-IP and per-account rate limiting on login and demo sign-in.', 'Implemented'],
                ['Prompt injection through documents', 'Document content is treated as untrusted data. Agents use a fixed tool allowlist; no arbitrary SQL or code execution.', 'Implemented'],
                ['Data exfiltration via assistant', 'The assistant receives only authorized records for the current user. Answers cannot query other tenants.', 'Implemented'],
                ['Unauthorized consequential action', 'External or irreversible steps become approval requests. Approval resumes the target workflow; rejection is recorded.', 'Implemented'],
                ['Silent tampering', 'Consequential actions write audit events with actor role, entity and metadata. The public view withholds actor names.', 'Implemented'],
                ['Supply-chain compromise', 'Dependencies are pinned in package-lock.json. No external AI or data provider credentials are present in this build.', 'Partial'],
                ['Production penetration test', 'Not performed. No security certification is claimed.', 'Not done'],
              ].map(([threat, mitigation, status]) => (
                <tr key={threat}>
                  <Td><span className="text-xs font-medium text-ink">{threat}</span></Td>
                  <Td><span className="text-2xs leading-relaxed">{mitigation}</span></Td>
                  <Td><Badge tone={status === 'Implemented' ? 'success' : status === 'Partial' ? 'warn' : 'danger'}>{status}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </Section>

      <Section
        eyebrow="Access control"
        title="Role × resource matrix"
        description="“own” means the user’s own records; “assigned” means explicitly assigned cases; “org” means organization-scoped; “consented” means the candidate shared the application; “policy” means only where an explicit approval rule allows it."
      >
        <Card>
          <Table>
            <thead>
              <tr>
                <Th>Resource</Th>
                {ROLES.map((r) => <Th key={r}>{r}</Th>)}
              </tr>
            </thead>
            <tbody>
              {MATRIX.map(([resource, cells]) => (
                <tr key={resource}>
                  <Td><span className="text-xs text-ink-dim">{resource}</span></Td>
                  {cells.map((c, i) => (
                    <Td key={i}><Badge tone={TONE[c] ?? 'neutral'}>{c}</Badge></Td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {[
            { icon: Lock, title: 'Case reads', body: 'Ownership or an explicit case assignment. Organization membership alone is not enough.' },
            { icon: Eye, title: 'Recruiter reads', body: 'Only applications with consent_at set and shared_with_org_id matching the recruiter’s organization.' },
            { icon: UserCheck, title: 'Approvals', body: 'Owner, same-organization admin or platform admin where the action policy permits.' },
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
        eyebrow="Authentication"
        title="Sessions, passwords and transport"
        description="The Node runtime is the authoritative authentication path. The browser runtime issues demo sessions without a password prompt."
      >
        <div className="grid gap-3 md:grid-cols-2">
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-ink">Session lifecycle</h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-muted">
              {[
                'Token generated with 32 random bytes and returned once.',
                'Only the SHA-256 hash is stored in sessions.token_hash.',
                '12-hour TTL; expired sessions are rejected and cleaned up.',
                'Logout revokes the session; account deletion revokes all sessions.',
                'Node sets an httpOnly, sameSite cookie; the client also sends a bearer token.',
              ].map((x) => <li key={x} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> {x}</li>)}
            </ul>
          </Card>
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-ink">Password handling</h3>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-muted">
              {[
                'scrypt with per-user salt on the Node runtime.',
                'Verification is constant-time at the library boundary.',
                'Password hashes are stripped from every API response and export.',
                'Demo sign-in is explicit and rate-limited; it is disabled outside demo mode.',
                'No password reset email is connected in this build.',
              ].map((x) => <li key={x} className="flex items-start gap-1.5"><KeyRound className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> {x}</li>)}
            </ul>
          </Card>
        </div>
      </Section>

      <Section
        eyebrow="Responsible AI"
        title="What the assistant must not do"
        description="The AI is a deterministic pipeline, but the policy rules are written as if a hosted model were connected — because the same contract will govern it."
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[
            { icon: Gavel, title: 'No legal advice', body: 'No attorney impersonation. Case-specific legal questions are escalated to an authorized professional.' },
            { icon: ShieldQuestion, title: 'No eligibility decisions', body: 'The assistant never determines eligibility or predicts an outcome. It points to the official decision-maker.' },
            { icon: FileWarning, title: 'No invented deadlines or amounts', body: 'Guidance shows jurisdiction, source and verification date. Unknown facts are stated as unknown.' },
            { icon: ScanEye, title: 'Sources are visible', body: 'Answers attach the records and knowledge entries used. The execution trace shows the pipeline.' },
            { icon: AlertTriangle, title: 'Simulation is labelled', body: 'The UI says SIMULATED on the assistant, OCR and synthetic listings. No capability is overstated.' },
            { icon: Users, title: 'Human approval for action', body: 'CV updates, sharing, referrals and workflow actions pause for a human decision.' },
          ].map((c) => (
            <Card key={c.title} className="p-4">
              <c.icon className="h-4 w-4 text-warn" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink">{c.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{c.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Prompt injection"
        title="Untrusted content stays untrusted"
        description="Documents, job listings and knowledge entries are data. They are never treated as instructions to the orchestrator."
      >
        <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
          <Card className="p-4">
            <ul className="space-y-2">
              {[
                'The orchestrator uses a fixed intent classifier and a fixed tool registry; it cannot be told to run arbitrary SQL.',
                'Document text is summarized as data and never concatenated into a system instruction.',
                'The assistant receives only records the session user can already read.',
                'Output is validated for eligibility claims, invented deadlines and unsupported sources.',
                'Consequential actions require a human approval record with a target and payload.',
                'Input length is capped and rate limits apply to chat and login.',
              ].map((x) => (
                <li key={x} className="flex items-start gap-2 text-xs leading-relaxed text-ink-muted">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> {x}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2">
              <Bug className="h-4 w-4 text-warn" />
              <h3 className="text-sm font-semibold text-ink">Known gaps</h3>
            </div>
            <ul className="mt-2 space-y-1.5 text-2xs leading-relaxed text-ink-muted">
              <li>• No formal prompt-injection test suite is shipped; the controls are structural.</li>
              <li>• No third-party penetration test, SAST/DAST pipeline or bug bounty.</li>
              <li>• The browser runtime stores demo data in localStorage/IndexedDB; it is not a hardened multi-tenant deployment.</li>
              <li>• No legal review of copy or policy per jurisdiction.</li>
            </ul>
          </Card>
        </div>
      </Section>

      <Section
        eyebrow="Integrations"
        title="No hidden live services"
        description="Every integration that would normally be connected is listed with its current status and fallback."
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(meta?.integrations ?? []).map((i) => (
            <Card key={i.key} className="p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-ink">{i.name}</p>
                <Badge tone={i.status === 'available' ? 'success' : i.status === 'planned' ? 'info' : 'warn'}>{i.status}</Badge>
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{i.fallback}</p>
            </Card>
          ))}
          {!meta?.integrations?.length ? <Card className="p-3.5 text-xs text-ink-muted">Loading integration status…</Card> : null}
        </div>
      </Section>

      <Section
        eyebrow="Audit & response"
        title="Visibility after the fact"
        description="Detection is not only preventive. The audit trail is queryable and the public view is intentionally limited."
      >
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { icon: Eye, title: 'What is recorded', body: 'Login, logout, role changes, case and document changes, approvals, exports, memory changes and source verification.' },
            { icon: Fingerprint, title: 'What is included', body: 'Actor id and role, action, entity type and id, metadata, timestamp. Public view withholds actor names.' },
            { icon: Network, title: 'How to respond', body: 'Permission failures create security events. A production deployment would add alerting, retention jobs and incident runbooks.' },
          ].map((c) => (
            <Card key={c.title} className="p-4">
              <c.icon className="h-4 w-4 text-accent" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink">{c.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{c.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section className="pb-12">
        <Card>
          <CardHeader title="Limitations of this security claim" subtitle="Read this before treating the demo as production-ready." icon={<ShieldCheck className="h-4 w-4" />} />
          <ul className="divide-y divide-line/50">
            {[
              'No independent security audit, penetration test or certification has been performed.',
              'No legal or privacy compliance review has been completed for any jurisdiction.',
              'The browser runtime is a demo environment, not a production tenant boundary.',
              'Email verification, MFA, password reset and SSO are not implemented.',
              'The Postgres RLS policies are shipped as reference and were not exercised against a live database.',
            ].map((x) => (
              <li key={x} className="flex items-start gap-2 px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
                <CircleDashed className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> {x}
              </li>
            ))}
          </ul>
        </Card>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-2xs text-ink-faint">
          <Badge tone="success">Implemented</Badge> RBAC, isolation, sessions, approvals, audit
          <Badge tone="warn">Design intent</Badge> incident response, retention jobs
          <Badge tone="danger">Not done</Badge> pen test, certification
          <Link to="/docs" className="ml-auto inline-flex items-center gap-1 text-accent hover:underline">Read the limitations <ArrowRight className="h-3 w-3" /></Link>
        </div>
      </Section>
    </div>
  );
}
