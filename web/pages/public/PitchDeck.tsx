import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Bot, Briefcase, Building2, CheckCircle2, ChevronLeft, ChevronRight,
  CircleDashed, Database, Gavel, Globe2, LayoutDashboard, Lock, Network, Rocket, ShieldCheck,
  Sparkles, Users, Workflow,
} from 'lucide-react';
import { PublicHero } from '../../components/PublicShell';
import { Badge, Button, Card } from '../../components/ui';
import { cn } from '../../lib/format';

interface Slide {
  kicker: string;
  title: string;
  subtitle?: string;
  body?: string;
  bullets?: Array<{ title: string; text: string }>;
  footer?: string;
  label?: string;
  labelTone?: 'success' | 'warn' | 'info' | 'neutral' | 'accent';
}

const SLIDES: Slide[] = [
  {
    kicker: 'Digonto · ZTL 2026 Challenge 1',
    title: 'Beyond Browsing. Beyond Boundaries.',
    subtitle: 'A connected, AI-native operating system for immigrant success.',
    body: 'One secure data model for journey, intelligence, agents, community, knowledge, automation and governance. Built as a working synthetic demo — with every limitation labelled.',
    footer: 'Synthetic data only. No real people, filings, listings or legal advice.',
    label: 'Working demo',
    labelTone: 'success',
  },
  {
    kicker: '01 · The problem',
    title: 'Settlement is fragmented by design.',
    body: 'A newcomer manages immigration, credentials, employment, language, housing and benefits across disconnected portals, PDFs, email threads and advice. Context is re-entered at every step, and no system is accountable for “what next?”.',
    bullets: [
      { title: 'Records are copied, not connected', text: 'The same passport and transcript are re-uploaded to every program. Expiry dates live in memory.' },
      { title: 'Generic AI lacks context and sources', text: 'Chatbots answer without your records, jurisdiction or verification date — and sometimes invent deadlines.' },
      { title: 'Consequential actions have no gate', text: 'Submissions and outreach happen in email with no approval, no audit trail and no clear escalation.' },
    ],
    label: 'Observed problem',
    labelTone: 'neutral',
  },
  {
    kicker: '02 · The insight',
    title: 'The unit of value is the next verified step.',
    body: 'Newcomers do not need another content library. They need a system that knows their records, respects their permissions, surfaces the next real dependency, and pauses before anything consequential happens.',
    bullets: [
      { title: 'Context over content', text: 'The assistant reads the user’s own case, checklist, career and learning records — not a generic knowledge dump.' },
      { title: 'Dependencies over deadlines', text: 'A blocked transcript is a dependency. A guessed processing time is a liability.' },
      { title: 'Approval over automation', text: 'Agents propose; humans decide. Every decision is recorded.' },
    ],
    label: 'Product thesis',
    labelTone: 'accent',
  },
  {
    kicker: '03 · The product',
    title: 'Seven systems. One operating system.',
    body: 'Each surface is a working page in the demo, sharing the same records, permissions and audit trail.',
    bullets: [
      { title: 'Journey + Intelligence', text: 'Stages, milestones, goals, tasks and a grounded assistant panel.' },
      { title: 'Agents + Connect', text: 'Seven specialist agents, referrals, events and organization workflows.' },
      { title: 'Knowledge + Flow + Shield', text: 'Sourced guidance, approval-gated workflows, RBAC, isolation and audit.' },
    ],
    footer: 'Seven systems · six role portals · seven agents · five workflows · 40+ tables.',
    label: 'Implemented',
    labelTone: 'success',
  },
  {
    kicker: '04 · The demo',
    title: 'One immigrant, three connected cases.',
    body: 'Nusrat Jahan is a fictional Bangladeshi finance professional relocating to Canada. Her Express Entry, ECA and spousal work permit cases share documents, tasks, approvals and an audit trail.',
    bullets: [
      { title: 'Missing documents become tasks', text: 'The ECA checklist is blocked on an institution-sealed transcript; the task is created and tracked.' },
      { title: 'CV improvement waits for approval', text: 'The Career agent proposes a summary change. Nothing is applied until the owner approves.' },
      { title: 'A second account proves isolation', text: 'Rafiq’s private case is not readable by Nusrat, even with the identifier.' },
    ],
    footer: 'Try it: /demo-user → Career → ask to improve CV → Approvals.',
    label: 'Synthetic story',
    labelTone: 'warn',
  },
  {
    kicker: '05 · Architecture',
    title: 'One API layer, two runtimes, one schema.',
    body: 'The same TypeScript handlers run on Node with node:sqlite and in the browser with SQLite compiled to WASM. The public static build is a real client-side application, not a mockup.',
    bullets: [
      { title: 'Shared contracts', text: 'Schema, validation, RBAC, workflows and agents live in /shared and are reused by both runtimes.' },
      { title: 'Postgres-ready', text: 'A production Postgres schema and row-level security policies ship in /db as the deployment reference.' },
      { title: 'Honest fallbacks', text: 'Unavailable integrations are enumerated with their deterministic or synthetic fallback.' },
    ],
    footer: 'Runtime badge visible on every public page and in the workspace status bar.',
    label: 'Implemented',
    labelTone: 'success',
  },
  {
    kicker: '06 · Trust',
    title: 'The safety model is the product differentiator.',
    body: 'Immigration support is high-stakes. Digonto is designed around what it must refuse to do as much as what it can do.',
    bullets: [
      { title: 'No legal advice or eligibility calls', text: 'No attorney impersonation, no outcome prediction, no invented amounts or deadlines. Jurisdiction + source + date on guidance.' },
      { title: 'Server-side RBAC and isolation', text: 'Role checks and organization scoping run in the API. Hiding a button is not a security boundary.' },
      { title: 'Approval + audit by default', text: 'External or irreversible actions pause for a human decision and produce an audit event.' },
    ],
    label: 'Design intent + implementation',
    labelTone: 'accent',
  },
  {
    kicker: '07 · Users',
    title: 'Six roles, each with a reason to return.',
    bullets: [
      { title: 'Immigrant', text: 'One place to see what is due, missing and next — with control over memory and data.' },
      { title: 'Professional + case worker', text: 'Assigned cases, shared notes and referral coordination without inbox archaeology.' },
      { title: 'Recruiter + organization admin', text: 'Consent-based candidate sharing; organization-wide audit and source governance.' },
      { title: 'Platform admin', text: 'Aggregate operations, role administration and verification — not a master key to private cases.' },
    ],
    label: 'Implemented roles',
    labelTone: 'success',
  },
  {
    kicker: '08 · Model',
    title: 'A plausible business model — not a validated one.',
    body: 'The demo does not claim pricing, revenue or market size. The design intent is institution-funded access, so the immigrant does not pay for basic navigation.',
    bullets: [
      { title: 'Organization subscriptions', text: 'Nonprofits, law firms and employers pay for seats, workflow automation and audit exports.' },
      { title: 'Sponsored settlement programs', text: 'Funded programs can sponsor access for a cohort with aggregate, privacy-preserving reporting.' },
      { title: 'No data sale', text: 'Records are not sold or used for advertising. Memory is user-visible and user-deletable.' },
    ],
    footer: 'Commercial assumptions are PLANNED / UNVERIFIED. No revenue is claimed.',
    label: 'PLANNED',
    labelTone: 'info',
  },
  {
    kicker: '09 · Differentiation',
    title: 'Connected, sourced, gated and auditable.',
    body: 'Most tools optimise one step: a document checklist, a job board, a chatbot, a CRM. Digonto’s advantage is the connective layer and the trust envelope around it.',
    bullets: [
      { title: 'vs. content sites', text: 'Context from the user’s own records, not another article.' },
      { title: 'vs. generic AI', text: 'Permission-scoped context, cited sources and an approval gate.' },
      { title: 'vs. case-management software', text: 'A consumer-grade journey plus organization portals on one model.' },
    ],
    footer: 'Competitive claims are qualitative; no competitor benchmarks were run.',
    label: 'UNVERIFIED comparison',
    labelTone: 'neutral',
  },
  {
    kicker: '10 · Roadmap',
    title: 'What ships now, next and later.',
    bullets: [
      { title: 'Now — implemented', text: 'Journey, cases, documents, career, credentials, language, housing, benefits, community, agents, workflows, approvals, audit, RBAC, exports.' },
      { title: 'Next — integration work', text: 'Hosted LLM behind the existing orchestration contract, real OCR with review queue, email notifications, live listing providers, Supabase/Postgres deployment.' },
      { title: 'Later — validation work', text: 'Legal review per jurisdiction, accessibility audit, penetration test, outcome measurement with partner organizations.' },
    ],
    footer: 'Roadmap items are PLANNED unless already labelled implemented in the product.',
    label: 'Mixed status',
    labelTone: 'warn',
  },
  {
    kicker: '11 · Close',
    title: 'Judge the working system, not the slide.',
    body: 'Open the workspace, run an approval, switch personas, ask a grounded question and inspect the audit trail. The limitations are documented because they are part of the honest design.',
    bullets: [
      { title: 'Start at /app', text: 'No login wall. The immigrant demo session opens automatically.' },
      { title: 'Follow /presentation', text: 'Eight scenes with routes and “what to notice” notes.' },
      { title: 'Inspect /security and /data', text: 'Threat model, RBAC matrix, schema, retention and responsible-AI limits.' },
    ],
    footer: 'Digonto · Beyond Browsing. Beyond Boundaries.',
    label: 'Start the demo',
    labelTone: 'success',
  },
];

const ICONS = [Rocket, Globe2, Sparkles, Network, FolderOpenIcon, Database, ShieldCheck, Users, Briefcase, Gavel, Workflow, LayoutDashboard];

function FolderOpenIcon(props: any) {
  return <Bot {...props} />;
}

export default function PitchDeck() {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const Icon = ICONS[index] ?? Sparkles;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div>
      <PublicHero
        eyebrow="Pitch deck · 12 slides"
        title="The case for a connected immigrant success OS."
        description="Use the arrows, the slide rail or your keyboard. Claims are labelled: implemented capabilities, simulated components and planned work are kept separate."
      >
        <Link to="/app" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          <LayoutDashboard className="h-4 w-4" /> Open the demo
        </Link>
        <Link to="/presentation" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Guided walkthrough
        </Link>
      </PublicHero>

      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="mono text-2xs text-ink-faint">{String(index + 1).padStart(2, '0')} / {SLIDES.length}</span>
            {slide.label ? <Badge tone={slide.labelTone ?? 'neutral'}>{slide.label}</Badge> : null}
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} icon={<ChevronLeft className="h-3.5 w-3.5" />}>
              Prev
            </Button>
            <Button size="sm" variant="primary" onClick={() => setIndex((i) => Math.min(SLIDES.length - 1, i + 1))} disabled={index === SLIDES.length - 1}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_15rem]">
          <Card className="relative overflow-hidden">
            <div className="absolute inset-0 grid-lines opacity-[0.18]" aria-hidden />
            <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-accent/10 blur-3xl" aria-hidden />
            <div className="relative flex min-h-[28rem] flex-col p-6 sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex rounded-xl border border-accent/30 bg-accent/10 p-2 text-accent"><Icon className="h-5 w-5" /></span>
                  <p className="label text-accent-light">{slide.kicker}</p>
                </div>
                <span className="mono text-2xs text-ink-faint">digonto / 2026</span>
              </div>

              <h1 className="mt-6 max-w-3xl text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-3xl">{slide.title}</h1>
              {slide.subtitle ? <p className="mt-2 max-w-2xl text-sm text-accent-light/90">{slide.subtitle}</p> : null}
              {slide.body ? <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-muted">{slide.body}</p> : null}

              {slide.bullets ? (
                <div className={cn('mt-5 grid gap-2.5', slide.bullets.length > 3 ? 'sm:grid-cols-2' : 'sm:grid-cols-3')}>
                  {slide.bullets.map((b) => (
                    <div key={b.title} className="rounded-lg border border-line/60 bg-navy-900/70 p-3">
                      <p className="text-xs font-semibold text-ink">{b.title}</p>
                      <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{b.text}</p>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="mt-auto pt-5">
                {slide.footer ? <p className="text-2xs leading-relaxed text-ink-faint">{slide.footer}</p> : null}
                <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2 text-2xs text-ink-faint">
                  <span>Beyond Browsing. Beyond Boundaries.</span>
                  <span>{index + 1} / {SLIDES.length}</span>
                </div>
              </div>
            </div>
          </Card>

          <div className="space-y-2">
            <p className="label px-1">Slides</p>
            <div className="max-h-[30rem] space-y-1 overflow-y-auto pr-1">
              {SLIDES.map((s, i) => (
                <button
                  key={s.title}
                  onClick={() => setIndex(i)}
                  className={cn(
                    'flex w-full items-start gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors',
                    i === index ? 'border-accent/40 bg-accent/10' : 'border-line/60 bg-navy-850 hover:border-line-strong',
                  )}
                >
                  <span className={cn('mono mt-0.5 text-2xs', i === index ? 'text-accent-light' : 'text-ink-faint')}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={cn('min-w-0 text-2xs leading-relaxed', i === index ? 'text-ink' : 'text-ink-muted')}>{s.title}</span>
                </button>
              ))}
            </div>
            <Card className="p-3">
              <p className="flex items-center gap-1.5 text-2xs font-semibold text-ink"><CircleDashed className="h-3 w-3 text-warn" /> Honesty note</p>
              <p className="mt-1 text-2xs leading-relaxed text-ink-muted">
                No market-size, revenue or outcome statistics are presented. The deck describes design intent and working demo capabilities only.
              </p>
            </Card>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-navy-900 px-4 py-3 text-2xs text-ink-faint">
          <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-ok" /> Working workflows</span>
          <span className="inline-flex items-center gap-1"><Bot className="h-3 w-3 text-warn" /> AI simulated</span>
          <span className="inline-flex items-center gap-1"><Lock className="h-3 w-3 text-accent" /> Server-side RBAC</span>
          <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3 text-accent" /> Organization isolation</span>
          <span className="ml-auto inline-flex items-center gap-1">Use <ArrowLeft className="h-3 w-3" /> <ArrowRight className="h-3 w-3" /> keys</span>
        </div>
      </div>
    </div>
  );
}
