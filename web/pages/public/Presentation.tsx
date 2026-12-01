import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Bot, CheckCircle2, ChevronLeft, ChevronRight, FileText, FolderOpen,
  Gavel, LayoutDashboard, Play, RotateCcw, ShieldCheck, Sparkles, Users, Workflow,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Button, Card } from '../../components/ui';
import { cn } from '../../lib/format';

interface Scene {
  id: number;
  eyebrow: string;
  title: string;
  route: string;
  routeLabel: string;
  seconds: number;
  icon: any;
  body: string;
  bullets: string[];
  notice: string;
  status: string;
  tone: 'success' | 'warn' | 'accent' | 'neutral';
}

const SCENES: Scene[] = [
  {
    id: 1,
    eyebrow: 'Scene 01 · The promise',
    title: 'Beyond browsing: one operating system for the whole journey',
    route: '/',
    routeLabel: 'Landing',
    seconds: 15,
    icon: Sparkles,
    body: 'Digonto connects seven systems on one secure data model. The judge experience starts without a login wall: the workspace opens directly into a synthetic immigrant session.',
    bullets: [
      'Seven systems: Journey, Intelligence, Agents, Connect, Knowledge, Flow, Shield.',
      'Six role-based portals, enforced by the API rather than hidden buttons.',
      'Every claim labelled IMPLEMENTED, SIMULATED, PLANNED or UNVERIFIED.',
    ],
    notice: 'The badge on every page tells you which runtime is active: Node server or browser WASM.',
    status: 'Working demo',
    tone: 'success',
  },
  {
    id: 2,
    eyebrow: 'Scene 02 · One workspace',
    title: 'The overview answers “what matters next?”',
    route: '/app',
    routeLabel: 'Workspace overview',
    seconds: 20,
    icon: LayoutDashboard,
    body: 'The overview is computed from the same records used everywhere else: open tasks, missing documents, case readiness, expiring items, goals and recent audit activity.',
    bullets: [
      'No hard-coded dashboard numbers: every KPI is a query result.',
      'Pending approvals are surfaced before anything irreversible happens.',
      'The right-hand Intelligence panel is available on every workspace screen.',
    ],
    notice: 'Open the account menu and switch persona — the same records remain, but the visible scope changes.',
    status: 'Implemented',
    tone: 'success',
  },
  {
    id: 3,
    eyebrow: 'Scene 03 · Journey and cases',
    title: 'Three cases, one timeline, honest readiness',
    route: '/app/cases',
    routeLabel: 'Cases',
    seconds: 25,
    icon: FolderOpen,
    body: 'Nusrat has an Express Entry case, an ECA case and a spousal open work permit case. Readiness is calculated from required checklist items, not from a guessed probability.',
    bullets: [
      'Case detail shows checklist state, notes, assignments and activity.',
      'The ECA case is blocked on an institution-sealed transcript — a real dependency, not an invented deadline.',
      'A second immigrant account owns a private case that this account cannot open.',
    ],
    notice: 'Try opening a case that is not yours. The API returns 403 and records a security audit event.',
    status: 'Implemented',
    tone: 'success',
  },
  {
    id: 4,
    eyebrow: 'Scene 04 · Documents',
    title: 'Missing items, expiry risk and a human review gate',
    route: '/app/documents',
    routeLabel: 'Documents',
    seconds: 25,
    icon: FileText,
    body: 'Documents are linked to cases and checklists. Extraction is simulated: fields have confidence scores and ambiguous values are explicitly flagged for review.',
    bullets: [
      'The degree certificate has an extraction field awaiting review — the UI does not pretend OCR is perfect.',
      'The bank statement is flagged because it expires in 12 days.',
      'Upload, review and delete actions are audited.',
    ],
    notice: 'OCR is SIMULATED in this build. The review gate is real; the extraction engine is not connected.',
    status: 'Simulated OCR',
    tone: 'warn',
  },
  {
    id: 5,
    eyebrow: 'Scene 05 · Credentials and career',
    title: 'No equivalency claims, no auto-submitted applications',
    route: '/app/credentials',
    routeLabel: 'Credentials',
    seconds: 25,
    icon: Users,
    body: 'The credential agent organises the assessment checklist and explains the process. It never states an equivalency outcome. The career agent proposes CV improvements, but the change is applied only after approval.',
    bullets: [
      'Credential status, provider reference and checklist are visible and editable.',
      'Job listings are labelled synthetic — not live vacancies.',
      'CV improvement creates an approval request; approval applies the change and writes an audit event.',
    ],
    notice: 'This is the clearest example of “AI proposes, the human decides”.',
    status: 'Implemented',
    tone: 'success',
  },
  {
    id: 6,
    eyebrow: 'Scene 06 · Intelligence',
    title: 'A real pipeline, a simulated language model',
    route: '/app/agents',
    routeLabel: 'Agents',
    seconds: 30,
    icon: Bot,
    body: 'Ask “Which documents are missing?” and watch the pipeline: intent detection → permission check → authorized context → agent selection → knowledge retrieval → structured response → validation.',
    bullets: [
      'Seven agents with fixed tool scopes and explicit escalation rules.',
      'Answers cite the user’s own records and show sources with jurisdiction and verification date.',
      'No hosted LLM is connected; response text is template-generated and labelled SIMULATED.',
    ],
    notice: 'Inspect the execution trace. It shows which records and sources were used — and which were refused.',
    status: 'Simulated engine',
    tone: 'warn',
  },
  {
    id: 7,
    eyebrow: 'Scene 07 · Flow and approvals',
    title: 'Automations pause where consequences begin',
    route: '/app/automations',
    routeLabel: 'Automations',
    seconds: 25,
    icon: Workflow,
    body: 'Five workflows connect the systems: case creation, saved jobs, learning goals, approaching deadlines and housing preferences. Any step with an external or irreversible effect becomes an approval gate.',
    bullets: [
      'Run the deadline workflow and watch it pause at the approval step.',
      'Approve or reject; the workflow resumes and records the decision.',
      'Approval decisions notify the owner and are written to the audit trail.',
    ],
    notice: 'Rejecting is a first-class outcome. Nothing is silently applied.',
    status: 'Implemented',
    tone: 'success',
  },
  {
    id: 8,
    eyebrow: 'Scene 08 · Trust and close',
    title: 'Governance is visible, testable and boring on purpose',
    route: '/audit',
    routeLabel: 'Audit trail',
    seconds: 20,
    icon: Gavel,
    body: 'The public audit route shows searchable synthetic events. The security page documents the threat model, RBAC matrix, organization isolation and responsible-AI limits.',
    bullets: [
      'Server-side role checks and organization scoping on every protected read.',
      'Session tokens hashed at rest, 12-hour expiry, revoked on logout.',
      'No attorney impersonation, no eligibility determinations, no invented deadlines or amounts.',
    ],
    notice: 'Close on the honesty contract: the limitations are part of the product, not a footnote.',
    status: 'Implemented',
    tone: 'success',
  },
];

export default function Presentation() {
  const [index, setIndex] = useState(0);
  const scene = SCENES[index];
  const progress = Math.round(((index + 1) / SCENES.length) * 100);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(SCENES.length - 1, i + 1));
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div>
      <PublicHero
        eyebrow="Presentation · 3-minute guided walkthrough"
        title="Eight scenes. One connected story."
        description="Use the arrows or the scene list. Each scene names the route to open, what to click, and what the honest label is for that capability."
      >
        <Link to="/app" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          <Play className="h-4 w-4" /> Open the live workspace
        </Link>
        <Link to="/pitchdeck" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Pitch deck <ArrowRight className="h-4 w-4" />
        </Link>
      </PublicHero>

      <Section className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="mono text-2xs text-ink-faint">SCENE {String(scene.id).padStart(2, '0')} / {String(SCENES.length).padStart(2, '0')}</span>
            <Badge tone={scene.tone}>{scene.status}</Badge>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} icon={<ChevronLeft className="h-3.5 w-3.5" />}>
              Previous
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIndex(0)} icon={<RotateCcw className="h-3.5 w-3.5" />}>
              Restart
            </Button>
            <Button size="sm" variant="primary" onClick={() => setIndex((i) => Math.min(SCENES.length - 1, i + 1))} disabled={index === SCENES.length - 1}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-navy-700">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </Section>

      <Section className="pt-2">
        <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="inline-flex rounded-xl border border-accent/25 bg-accent/10 p-2.5 text-accent"><scene.icon className="h-5 w-5" /></span>
              <div>
                <p className="label text-accent-light">{scene.eyebrow}</p>
                <h2 className="mt-1 text-xl font-semibold leading-tight tracking-tight text-ink sm:text-2xl">{scene.title}</h2>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">{scene.body}</p>
            <ul className="mt-4 space-y-2">
              {scene.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2 text-xs leading-relaxed text-ink-dim">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> {b}
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-lg border border-line/70 bg-navy-900 px-3 py-2.5">
              <p className="label mb-1">What to notice</p>
              <p className="text-xs leading-relaxed text-ink-muted">{scene.notice}</p>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link to={scene.route} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-navy-950 hover:bg-accent-light">
                Open {scene.routeLabel} <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <span className="mono text-2xs text-ink-faint">{scene.route}</span>
              <span className="ml-auto inline-flex items-center gap-1 text-2xs text-ink-faint">
                <Play className="h-3 w-3" /> ~{scene.seconds}s
              </span>
            </div>
          </Card>

          <div className="space-y-3">
            <Card>
              <div className="border-b border-line/70 px-3 py-2">
                <p className="text-xs font-semibold text-ink">Scene list</p>
              </div>
              <ol className="max-h-[26rem] overflow-y-auto p-1.5">
                {SCENES.map((s, i) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setIndex(i)}
                      className={cn(
                        'flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition-colors',
                        i === index ? 'bg-accent/10' : 'hover:bg-navy-800',
                      )}
                    >
                      <span className={cn('mono mt-0.5 text-2xs', i === index ? 'text-accent-light' : 'text-ink-faint')}>{String(s.id).padStart(2, '0')}</span>
                      <span className="min-w-0">
                        <span className={cn('block text-xs font-medium', i === index ? 'text-ink' : 'text-ink-dim')}>{s.title}</span>
                        <span className="mt-0.5 block text-2xs text-ink-faint">{s.routeLabel}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </Card>
            <Card className="p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-ok" />
                <p className="text-xs font-semibold text-ink">Presenter note</p>
              </div>
              <p className="mt-1.5 text-2xs leading-relaxed text-ink-muted">
                Keep the honesty frame explicit: the workflows, permissions and audit trail are real code; the language model, OCR, listings and
                integrations are simulated or absent. Judges should leave knowing exactly which is which.
              </p>
            </Card>
          </div>
        </div>
      </Section>

      <Section className="pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/70 bg-navy-900 px-4 py-3">
          <p className="text-xs text-ink-muted">
            Prefer a narrative? The pitch deck covers the problem, product, architecture, trust model and roadmap in 12 slides.
          </p>
          <Link to="/pitchdeck" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
            Open pitch deck <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </Section>
    </div>
  );
}
