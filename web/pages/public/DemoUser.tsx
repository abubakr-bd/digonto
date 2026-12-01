import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Bot, CheckCircle2, ChevronRight, Clock, FileWarning,
  FolderOpen, Gavel, LayoutDashboard, ListChecks, RefreshCw, ShieldCheck, Sparkles, UserCog, Users,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Button, Card, CardHeader, KpiTile, useToast } from '../../components/ui';
import { DEMO_STEPS } from '../../lib/nav';
import { useApiQuery } from '../../lib/hooks';
import { useSession } from '../../lib/session';
import { titleCase } from '../../lib/format';

const TRY_THESE = [
  {
    title: 'Approve a CV improvement',
    body: 'Open Career → ask the assistant to improve your CV → review the proposed change → approve it in Approvals. The change is applied only after approval and written to the audit trail.',
    href: '/app/career',
    cta: 'Open Career',
    icon: Sparkles,
  },
  {
    title: 'Run an approval-gated workflow',
    body: 'Open Automations → run the deadline workflow → watch it pause at the approval gate → approve or reject it and see the resumed steps.',
    href: '/app/automations',
    cta: 'Open Automations',
    icon: ListChecks,
  },
  {
    title: 'Ask a grounded question',
    body: 'In the right-hand Intelligence panel, ask “Which documents are missing?” The answer cites your own checklist state and shows sources — no invented deadlines.',
    href: '/app',
    cta: 'Open workspace',
    icon: Bot,
  },
  {
    title: 'Switch to a professional',
    body: 'Use the account menu → switch to Farhan Rahman (Authorized Professional). The case list changes to assigned cases only; the immigrant’s private data is not reachable.',
    href: '/app/portal',
    cta: 'Open portals',
    icon: UserCog,
  },
  {
    title: 'Inspect the audit trail',
    body: 'Every action above produces an audit event. Search the public audit view for the action you just took.',
    href: '/audit',
    cta: 'Open audit trail',
    icon: Gavel,
  },
];

export default function DemoUser() {
  const { user, meta, loginDemo } = useSession();
  const { push } = useToast();
  const overview = useApiQuery<any>(['overview'], '/overview');

  const d = overview.data;

  return (
    <div>
      <PublicHero
        eyebrow="Guided demo · Immigrant persona"
        title="Meet Nusrat Jahan. Follow one connected journey."
        description="Nusrat is a fictional Bangladeshi finance professional relocating to Canada. Her demo record set spans three immigration cases, nine documents, a credential assessment, a job search, a language plan, housing options and a community referral. Nothing here is a real person or a real filing."
        aside={
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/30 bg-accent/10 text-sm font-semibold text-accent-light">NJ</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{user?.fullName ?? 'Nusrat Jahan'}</p>
                <p className="truncate text-2xs text-ink-faint">{user?.email ?? 'nusrat@demo.digonto.app'}</p>
              </div>
              <Badge tone="accent" className="ml-auto">{titleCase(user?.role ?? 'immigrant')}</Badge>
            </div>
            <dl className="mt-3 space-y-1.5 border-t border-line/60 pt-2.5 text-2xs">
              <div className="flex items-center justify-between"><dt className="text-ink-faint">Origin → destination</dt><dd className="text-ink-dim">Bangladesh → Canada</dd></div>
              <div className="flex items-center justify-between"><dt className="text-ink-faint">Journey stage</dt><dd className="text-ink-dim">Application</dd></div>
              <div className="flex items-center justify-between"><dt className="text-ink-faint">Cases</dt><dd className="text-ink-dim">{d ? d.cases.length : '—'} active</dd></div>
              <div className="flex items-center justify-between"><dt className="text-ink-faint">Pending approvals</dt><dd className={d?.pendingApprovals ? 'text-warn' : 'text-ink-dim'}>{d?.pendingApprovals ?? '—'}</dd></div>
              <div className="flex items-center justify-between"><dt className="text-ink-faint">Language</dt><dd className="text-ink-dim">English + Bangla</dd></div>
            </dl>
            <div className="mt-3 flex gap-2">
              <Link to="/app" className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent text-xs font-semibold text-navy-950 hover:bg-accent-light">
                <LayoutDashboard className="h-3.5 w-3.5" /> Open workspace
              </Link>
              <Link to="/demo-admin" className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line px-2.5 text-xs text-ink-dim hover:border-accent/50 hover:text-ink">
                <ShieldCheck className="h-3.5 w-3.5" /> Admin demo
              </Link>
            </div>
          </Card>
        }
      >
        <Link to="/app" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Start the tour <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/presentation" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Narrated walkthrough
        </Link>
      </PublicHero>

      <div className="border-b border-line/70 bg-navy-900/50">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-3 px-4 py-4 sm:px-6 lg:grid-cols-4">
          <KpiTile label="Open tasks" value={d?.stats?.openTasks ?? '—'} sub={d ? `${d.stats.completedTasks} completed` : 'loading'} icon={<CheckCircle2 className="h-4 w-4" />} tone="accent" />
          <KpiTile label="Missing documents" value={d?.stats?.missingDocuments ?? '—'} sub={d ? `${d.stats.documentsNeedingReview} need review` : 'loading'} icon={<FileWarning className="h-4 w-4" />} tone="warn" />
          <KpiTile label="Active cases" value={d?.stats?.activeCases ?? '—'} sub={d ? `${d.cases.length} total` : 'loading'} icon={<FolderOpen className="h-4 w-4" />} tone="info" />
          <KpiTile label="Pending approvals" value={d?.pendingApprovals ?? '—'} sub="Actions waiting for you" icon={<Clock className="h-4 w-4" />} tone={d?.pendingApprovals ? 'warn' : 'success'} />
        </div>
      </div>

      <Section
        eyebrow="The route"
        title="Twelve stops, one continuous story"
        description="Each stop is a real working page backed by the seeded dataset. The order tells the story; jump anywhere you like."
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_STEPS.map((step, i) => (
            <Link key={step.path} to={step.path} className="group flex items-start gap-3 rounded-xl border border-line/70 bg-navy-850 p-3 transition-colors hover:border-accent/40">
              <span className="mono flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-navy-900 text-2xs text-accent-light">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  {step.label}
                  <ArrowUpRight className="h-3 w-3 text-ink-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
                <span className="mt-0.5 block text-2xs leading-relaxed text-ink-faint">{step.note}</span>
              </span>
            </Link>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Try it yourself"
        title="Five actions that prove the system is connected"
        description="These are the flows most worth judging: approval gates, role isolation, grounded answers and auditability."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {TRY_THESE.map((t, i) => (
            <Card key={t.title} className="flex flex-col p-4">
              <div className="flex items-start gap-2.5">
                <span className="inline-flex rounded-lg border border-accent/25 bg-accent/10 p-1.5 text-accent"><t.icon className="h-3.5 w-3.5" /></span>
                <div>
                  <p className="text-2xs text-ink-faint">Try #{i + 1}</p>
                  <h3 className="text-sm font-semibold text-ink">{t.title}</h3>
                </div>
              </div>
              <p className="mt-2 flex-1 text-xs leading-relaxed text-ink-muted">{t.body}</p>
              <Link to={t.href} className="mt-2.5 inline-flex items-center gap-1 text-2xs font-medium text-accent hover:underline">
                {t.cta} <ChevronRight className="h-3 w-3" />
              </Link>
            </Card>
          ))}
          <Card className="flex flex-col justify-between border-dashed p-4">
            <div>
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-ink-muted" />
                <h3 className="text-sm font-semibold text-ink">Reset the demo</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                On the static build, the dataset is stored in your browser. Clearing site data restores the seeded state. On the Node runtime, restarting
                the server rebuilds the in-memory database.
              </p>
            </div>
            <p className="mt-2 text-2xs text-ink-faint">No destructive reset button is exposed to judges.</p>
          </Card>
        </div>
      </Section>

      <Section
        eyebrow="Role switch"
        title="Change the lens without changing the data"
        description="Switching persona creates a new server session. The underlying records stay the same; what you can read changes."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(meta?.demoAccounts ?? []).filter((a) => a.persona !== 'immigrant').map((a) => (
            <Card key={a.persona} className="flex flex-col p-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold text-ink">{a.label.split('—')[1]?.trim() ?? a.label}</h3>
              </div>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-ink-muted">{a.label.split('—')[0]?.trim()}</p>
              <p className="mt-1.5 text-2xs text-ink-faint">{a.email}</p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() =>
                  loginDemo(a.persona).then(() => {
                    push({ title: 'Persona switched', description: a.label, tone: 'success' });
                  })
                }
              >
                <BadgeCheck className="h-3.5 w-3.5" /> Switch persona
              </Button>
            </Card>
          ))}
        </div>
        <div className="mt-3 rounded-xl border border-line/70 bg-navy-900 p-4 text-xs leading-relaxed text-ink-muted">
          <span className="font-medium text-ink-dim">What to notice:</span> the professional portal shows only cases assigned to Farhan. The recruiter
          portal shows only applications where Nusrat explicitly shared her profile. The organization admin sees aggregate audit and source data, not
          private case content. The API returns 403 for anything else.
        </div>
      </Section>
    </div>
  );
}
