import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Bot, Briefcase, Building2, BookOpen, CheckCircle2, CircleDashed,
  Database, FileText, FolderOpen, Gavel, Globe2, GraduationCap, HandCoins, Home, Languages,
  LayoutDashboard, Lock, Network, Presentation, Route as RouteIcon, ShieldCheck, Sparkles, Users,
  Workflow,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, Pill } from '../../components/ui';
import { PUBLIC_ROUTES } from '../../lib/nav';
import { cn } from '../../lib/format';
import { useSession } from '../../lib/session';

const SYSTEMS = [
  {
    name: 'Journey',
    icon: RouteIcon,
    href: '/app/journey',
    desc: 'Six configurable stages, milestones, goals and next actions — one spine for the whole settlement journey.',
    status: 'Implemented',
  },
  {
    name: 'Intelligence',
    icon: Sparkles,
    href: '/app/agents',
    desc: 'A deterministic orchestration pipeline: intent → permissions → authorized context → agent → sources → approval.',
    status: 'Simulated engine',
  },
  {
    name: 'Agents',
    icon: Bot,
    href: '/app/agents',
    desc: 'Seven specialist agents with fixed tool scopes, visible execution traces and explicit escalation rules.',
    status: 'Implemented',
  },
  {
    name: 'Connect',
    icon: Users,
    href: '/app/community',
    desc: 'Referrals, community events and organization workflows with consent and approval gates.',
    status: 'Implemented',
  },
  {
    name: 'Knowledge',
    icon: BookOpen,
    href: '/app/knowledge',
    desc: 'Curated, sourced guidance with jurisdiction, official URL and verification date on every entry.',
    status: 'Implemented',
  },
  {
    name: 'Flow',
    icon: Workflow,
    href: '/app/automations',
    desc: 'Five connected workflows that create tasks, pause for approval and resume with a full audit trail.',
    status: 'Implemented',
  },
  {
    name: 'Shield',
    icon: ShieldCheck,
    href: '/security',
    desc: 'Server-side RBAC, organization isolation, session hygiene, audit logging and responsible-AI guardrails.',
    status: 'Implemented',
  },
];

const PERSONAS = [
  { role: 'Immigrant', icon: Users, desc: 'Owns the journey, cases, documents and approvals.', href: '/demo-user', cta: 'Open guided demo' },
  { role: 'Authorized Professional', icon: Briefcase, desc: 'Sees only assigned cases and shared notes.', href: '/demo-user', cta: 'Switch persona in demo' },
  { role: 'Nonprofit Case Worker', icon: HandCoins, desc: 'Coordinates referrals, services and events.', href: '/demo-user', cta: 'Switch persona in demo' },
  { role: 'Recruiter / Employer', icon: Building2, desc: 'Sees only applications a candidate explicitly shared.', href: '/demo-user', cta: 'Switch persona in demo' },
  { role: 'Organization Admin', icon: ShieldCheck, desc: 'Organization-wide audit and source governance.', href: '/demo-admin', cta: 'Open admin demo' },
  { role: 'Platform Admin', icon: Gavel, desc: 'Platform metrics, roles and verification controls.', href: '/demo-admin', cta: 'Open admin demo' },
];

const STATUS = [
  { label: 'IMPLEMENTED', tone: 'success' as const, text: 'Working data flows, RBAC, approvals, audit, exports and workflows — verified in tests.' },
  { label: 'SIMULATED', tone: 'warn' as const, text: 'The AI assistant is a real rule-based pipeline with template responses, not a hosted LLM. OCR extraction and listings are synthetic.' },
  { label: 'PLANNED', tone: 'info' as const, text: 'Hosted LLM, live job/rental feeds, email delivery, payments and Supabase deployment are designed for but not connected.' },
  { label: 'UNVERIFIED', tone: 'neutral' as const, text: 'No production load, legal review, security certification or real-user outcomes are claimed.' },
];

export default function Landing() {
  const { meta } = useSession();

  return (
    <div>
      <PublicHero
        eyebrow="ZTL 2026 · Challenge 1 · Immigrant success OS"
        title={
          <>
            Beyond Browsing.
            <br />
            <span className="text-accent-light">Beyond Boundaries.</span>
          </>
        }
        description="Digonto is one connected, AI-native operating system for immigrant success — journey, intelligence, agents, community, knowledge, automation and governance on a single secure data model. Built as a working synthetic demo, with every limitation labelled."
        aside={
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line/70 px-3 py-2">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-danger/70" />
                <span className="h-2 w-2 rounded-full bg-warn/70" />
                <span className="h-2 w-2 rounded-full bg-ok/70" />
              </div>
              <span className="mono text-2xs text-ink-faint">digonto / workspace</span>
              <Badge tone="warn">demo</Badge>
            </div>
            <div className="space-y-2.5 p-3">
              <div className="flex items-center justify-between">
                <span className="label">Journey stage</span>
                <Badge tone="accent">Application</Badge>
              </div>
              <div>
                <div className="flex items-center justify-between text-2xs text-ink-muted">
                  <span>Milestone progress</span>
                  <span className="mono text-ink-dim">62%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-navy-700">
                  <div className="h-full w-[62%] rounded-full bg-accent" />
                </div>
              </div>
              <div className="rounded-lg border border-warn/25 bg-warn/[0.06] px-2.5 py-2">
                <p className="flex items-center gap-1.5 text-2xs font-semibold text-warn">
                  <Gavel className="h-3 w-3" /> Approval required
                </p>
                <p className="mt-0.5 text-2xs leading-relaxed text-ink-muted">CV summary update prepared by the Career agent. Nothing is applied until you approve.</p>
              </div>
              <div className="rounded-lg border border-line/70 bg-navy-900 px-2.5 py-2">
                <p className="flex items-center gap-1.5 text-2xs font-semibold text-ink-dim">
                  <Bot className="h-3 w-3 text-accent" /> Community &amp; Case Manager
                </p>
                <p className="mt-0.5 text-2xs leading-relaxed text-ink-muted">“Your ECA is blocked on an institution-sealed transcript. That is the highest-impact next step this week.”</p>
                <p className="mt-1 text-[0.625rem] text-ink-faint">SIMULATED · grounded in 3 authorized records</p>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[
                  ['Open tasks', '5'],
                  ['Missing docs', '3'],
                  ['Readiness', '71%'],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line/60 bg-navy-900 px-1.5 py-1.5">
                    <p className="text-base font-semibold text-ink">{v}</p>
                    <p className="text-[0.625rem] text-ink-faint">{k}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-line/60 bg-navy-900/70 px-3 py-1.5 text-[0.625rem] text-ink-faint">
              Illustrative view of the seeded synthetic demo record set.
            </div>
          </Card>
        }
      >
        <Link
          to="/app"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 transition-colors hover:bg-accent-light"
        >
          <LayoutDashboard className="h-4 w-4" /> Enter the workspace
        </Link>
        <Link
          to="/presentation"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim transition-colors hover:border-accent/50 hover:text-ink"
        >
          <Presentation className="h-4 w-4" /> 3-minute walkthrough
        </Link>
        <Link
          to="/pitchdeck"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
        >
          Pitch deck <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </PublicHero>

      <div className="border-b border-line/70 bg-navy-900/50">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-px overflow-hidden px-4 sm:px-6 md:grid-cols-6">
          {[
            ['7', 'connected systems'],
            ['6', 'role-based portals'],
            ['7', 'specialist agents'],
            ['5', 'approval-gated workflows'],
            ['40+', 'database tables'],
            ['13', 'public judge routes'],
          ].map(([value, label]) => (
            <div key={label} className="py-4 text-center">
              <p className="text-xl font-semibold tracking-tight text-ink">{value}</p>
              <p className="mt-0.5 text-2xs text-ink-faint">{label}</p>
            </div>
          ))}
        </div>
      </div>

      <Section
        eyebrow="The problem"
        title="Settlement support is fragmented by design"
        description="A newcomer navigates immigration, credentials, employment, language, housing and benefits across disconnected portals, PDFs and advice threads. Nothing shares context, and nothing is accountable for the next step."
      >
        <div className="grid gap-3 md:grid-cols-3">
          {[
            {
              icon: FolderOpen,
              title: 'Fragmented records',
              body: 'The same passport, transcript and proof of funds are re-uploaded to every program. Expiry dates live in someone’s memory.',
            },
            {
              icon: Bot,
              title: 'Generic AI advice',
              body: 'Chatbots answer without your records, without jurisdiction and without sources — and sometimes invent deadlines.',
            },
            {
              icon: Gavel,
              title: 'No accountability layer',
              body: 'Consequential actions happen in email and chat with no approval, no audit trail and no clear escalation path.',
            },
          ].map((item) => (
            <Card key={item.title} className="p-4">
              <span className="inline-flex rounded-lg border border-line bg-navy-900 p-2 text-accent"><item.icon className="h-4 w-4" /></span>
              <h3 className="mt-2.5 text-sm font-semibold text-ink">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="The product"
        title="Seven systems. One secure data model."
        description="Each system is a working surface in the demo. They share the same records, permissions and audit trail, so a change in one is visible everywhere it matters."
        action={<Link to="/architecture" className="text-xs text-accent hover:underline">See the architecture →</Link>}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SYSTEMS.map((s, i) => (
            <Link key={s.name} to={s.href} className="group">
              <Card className="h-full p-4 transition-colors group-hover:border-accent/40">
                <div className="flex items-start justify-between gap-2">
                  <span className="inline-flex rounded-lg border border-line bg-navy-900 p-2 text-accent"><s.icon className="h-4 w-4" /></span>
                  <span className="mono text-2xs text-ink-faint">0{i + 1}</span>
                </div>
                <h3 className="mt-2.5 flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {s.name}
                  <ArrowUpRight className="h-3 w-3 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{s.desc}</p>
                <div className="mt-2.5">
                  <Badge tone={s.status === 'Simulated engine' ? 'warn' : 'success'}>{s.status}</Badge>
                </div>
              </Card>
            </Link>
          ))}
          <Card className="flex flex-col justify-between border-dashed p-4">
            <div>
              <span className="inline-flex rounded-lg border border-line bg-navy-900 p-2 text-ink-muted"><Network className="h-4 w-4" /></span>
              <h3 className="mt-2.5 text-sm font-semibold text-ink">The connective tissue</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                Cases, documents, tasks, applications, referrals and approvals are linked by shared identifiers — not copied between modules.
              </p>
            </div>
            <Link to="/data" className="mt-3 inline-flex items-center gap-1 text-xs text-accent hover:underline">
              Inspect the data model <ArrowRight className="h-3 w-3" />
            </Link>
          </Card>
        </div>
      </Section>

      <Section
        eyebrow="Role-based portals"
        title="The right view for every person in the journey"
        description="Roles are enforced by the API, not by hiding buttons. Organization isolation is checked on every case, document and application read."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PERSONAS.map((p) => (
            <Card key={p.role} className="flex flex-col p-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex rounded-lg border border-line bg-navy-900 p-1.5 text-accent"><p.icon className="h-3.5 w-3.5" /></span>
                <h3 className="text-sm font-semibold text-ink">{p.role}</h3>
              </div>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-ink-muted">{p.desc}</p>
              <Link to={p.href} className="mt-2.5 inline-flex items-center gap-1 text-2xs font-medium text-accent hover:underline">
                {p.cta} <ArrowUpRight className="h-3 w-3" />
              </Link>
            </Card>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line/70 bg-navy-900 px-4 py-3">
          <Lock className="h-3.5 w-3.5 text-ok" />
          <p className="text-xs leading-relaxed text-ink-muted">
            <span className="font-medium text-ink-dim">Isolation test included:</span> a second immigrant account (Rafiq Hossain) owns a private case. The
            demo proves the first account cannot read it, even by guessing the identifier.
          </p>
          <Link to="/security" className="ml-auto text-2xs text-accent hover:underline">Security model →</Link>
        </div>
      </Section>

      <Section
        eyebrow="Honesty contract"
        title="What is real, what is simulated, what is not built"
        description="Every claim on this site maps to one of four labels. The same labels appear inside the product and in the documentation."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {STATUS.map((s) => (
            <Card key={s.label} className="p-4">
              <Badge tone={s.tone}>{s.label}</Badge>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{s.text}</p>
            </Card>
          ))}
        </div>
        <div className="mt-3 rounded-xl border border-line/70 bg-navy-900 p-4">
          <p className="text-xs leading-relaxed text-ink-muted">
            <span className="font-medium text-ink-dim">Legal safeguards:</span> Digonto does not impersonate an attorney, does not determine
            eligibility, and does not invent deadlines or amounts. Guidance shows jurisdiction, source and verification date, and directs case-specific
            questions to a licensed professional or the official agency.
          </p>
        </div>
      </Section>

      <Section
        eyebrow="Judge experience"
        title="Thirteen public routes, no login wall"
        description="Open the workspace directly, follow the guided demo, inspect the architecture and data model, read the security model, search the audit trail, or review the exact brief."
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {PUBLIC_ROUTES.map((r) => (
            <Link
              key={r.to}
              to={r.to}
              className="group flex items-start gap-2.5 rounded-lg border border-line/70 bg-navy-850 px-3 py-2.5 transition-colors hover:border-accent/40"
            >
              <r.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-ink">{r.label}</span>
                  <span className="mono text-[0.625rem] text-ink-faint">{r.to}</span>
                </span>
                <span className="mt-0.5 block text-2xs leading-relaxed text-ink-faint">{r.desc}</span>
              </span>
              <ArrowUpRight className="ml-auto mt-0.5 h-3 w-3 shrink-0 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          ))}
        </div>
      </Section>

      <Section className="pb-14">
        <div className="relative overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-br from-accent/[0.08] via-navy-850 to-navy-900 p-6 sm:p-8">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" aria-hidden />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="label text-accent-light">Start here</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Meet Nusrat, then break the system yourself.</h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-muted">
                The demo follows a fictional Bangladeshi finance professional relocating to Canada. Every record is synthetic. Try an approval, switch
                personas, ask the assistant for a next step, then inspect the audit trail it leaves behind.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/demo-user" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
                <Sparkles className="h-4 w-4" /> Guided demo
              </Link>
              <Link to="/audit" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
                <Gavel className="h-4 w-4" /> Audit trail
              </Link>
            </div>
          </div>
        </div>
      </Section>

      <div className="border-t border-line/60 bg-navy-950">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 text-2xs text-ink-faint sm:px-6">
          <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-ok" /> Working workflows</span>
          <span className="inline-flex items-center gap-1"><CircleDashed className="h-3 w-3 text-warn" /> AI engine simulated</span>
          <span className="inline-flex items-center gap-1"><Globe2 className="h-3 w-3 text-accent" /> English + Bangla</span>
          <span className="inline-flex items-center gap-1"><Database className="h-3 w-3 text-accent" /> SQLite now, Postgres schema shipped</span>
          <span className="inline-flex items-center gap-1"><GraduationCap className="h-3 w-3 text-accent" /> No eligibility decisions</span>
          <span className="inline-flex items-center gap-1"><Home className="h-3 w-3 text-accent" /> Synthetic listings</span>
          <span className="ml-auto inline-flex items-center gap-1"><Languages className="h-3 w-3" /> {meta?.aiLabel ? 'AI labelled in-product' : 'AI labelled in-product'}</span>
        </div>
      </div>
    </div>
  );
}
