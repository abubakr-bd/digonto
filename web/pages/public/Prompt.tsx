import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, FileCode2, ArrowRight, ShieldCheck, Sparkles, Terminal } from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Button, Card, CardHeader, useToast } from '../../components/ui';

const PROMPT = `# DIGONTO — MASTER BUILD BRIEF
# ZTL 2026 · Challenge 1 · Immigrant Success Operating System

## ROLE
You are a senior full-stack product engineer and design lead. Build a complete,
working, judge-ready product — not a landing-page mockup and not a slide deck.
Every claim must map to working code or be explicitly labelled otherwise.

## OBJECTIVE
Build "Digonto" — a connected, AI-native immigrant success operating system that
helps a newcomer understand what to do next across immigration, credentials,
career, language, housing, benefits and community — with one secure data model,
role-based portals, specialist agents, approval-gated workflows and an audit trail.

Tagline: "Beyond Browsing. Beyond Boundaries."

## NON-NEGOTIABLE HONESTY RULES
1. Label every capability as IMPLEMENTED, SIMULATED, PLANNED or UNVERIFIED.
2. Never claim a hosted LLM, OCR, live listings, email, maps or payments unless
   it is actually connected. If credentials are unavailable, ship a deterministic
   or synthetic fallback and label it in the UI and docs.
3. Never invent statistics, deadlines, amounts, processing times or outcomes.
4. No attorney impersonation. No eligibility determinations. No legal advice.
5. Guidance must show jurisdiction, source and verification date, and direct
   case-specific questions to a licensed professional or the official agency.
6. Report testing honestly as PASS / FAIL / NOT RUN. Do not claim untested success.

## SEVEN CONNECTED SYSTEMS (ONE DATA MODEL)
1. Journey — six configurable stages, milestones, goals, tasks, next actions.
2. Intelligence — contextual assistant grounded in the user's authorized records.
3. Agents — seven specialist agents with fixed tool scopes and escalation rules.
4. Connect — referrals, community services, events and organization workflows.
5. Knowledge — curated, sourced guidance with jurisdiction + date + official URL.
6. Flow — approval-gated workflows connecting the systems.
7. Shield — server-side RBAC, organization isolation, audit, responsible AI.

## PUBLIC ROUTES (NO LOGIN WALL — 13 REQUIRED)
/                Landing
/app             Workspace (auto-enters the immigrant demo session)
/demo-user       Guided synthetic immigrant journey
/demo-admin      Synthetic admin workflows
/presentation    Guided 3-minute walkthrough
/pitchdeck       12-slide investor-style deck
/architecture    System, data and agent architecture
/data            Schema, dictionary and data flows
/security        Threat model, RBAC, responsible AI
/admin           Public-safe governance overview
/audit           Searchable synthetic audit trail
/prompt          This master brief
/docs            Product, technical and limitations documentation
Every public page must link to the others through a persistent Judge Hub.

## ROLES (SERVER-SIDE RBAC + ORG ISOLATION)
Immigrant, Authorized Professional, Nonprofit Case Worker, Recruiter/Employer,
Organization Admin, Platform Admin, Demo User.
- Role is resolved from the session, never from a request body.
- Case reads require ownership or explicit assignment.
- Recruiters see only applications with explicit candidate consent.
- Organization admins are scoped to their organization.
- Platform admin does not automatically read private case content.
- Include a second immigrant account to prove isolation in tests.

## DESIGN SYSTEM — DIGONTO SIGNATURE
Backgrounds: #080D19, #0D1424, #0A1020, #121D30
Accent: #22D3EE / #67E8F9
Text: #F1F5F9; muted #94A3B8; border #243248
Success #34D399; warning #FBBF24; danger #FB7185
Font: Inter. Layout: left sidebar + central workspace + collapsible right AI panel.
Browser/workspace-inspired navigation with tabs, command palette and status bar.
Responsive, keyboard accessible, visible focus states, reduced-motion support.
English + Bangla interface support (navigation and key journey labels).

## DATA MODEL
Single schema shared by every system. At minimum cover: organizations, profiles,
memberships, sessions, preferences, journey stages/journeys/milestones/goals,
immigration cases/assignments/notes/activities, tasks, documents/blobs/extractions/
checklists, career/employment/education/skills, job listings/applications,
credential evaluations, language courses/progress, housing preferences/listings/
saved, knowledge sources/documents/full-text search, benefit programs/saved
resources, nonprofit services/referrals/events, AI agents/conversations/messages/
executions/memory, workflows/executions, approvals, notifications, audit logs.
Ship a production Postgres schema + row-level security policies in /db.

## AI ARCHITECTURE
Build a real deterministic orchestration pipeline:
intent detection -> permission check -> authorized context retrieval -> agent
selection -> knowledge retrieval -> structured response -> validation -> approval
-> action -> audit.
- No arbitrary SQL and no unrestricted code execution.
- Agents may only call fixed tools listed in the registry.
- Responses cite the user's records and show sources with jurisdiction + date.
- If an action is consequential, create an approval request instead of applying it.
- If no LLM credential is available, generate template responses and label the
  engine SIMULATED in the UI. Do not pretend a model is connected.

## WORKFLOWS & APPROVALS
Implement at least five workflows: case created, job saved, learning goal,
approaching verified deadline, housing preferences changed. Any external or
irreversible step pauses for approval. Approval resumes the workflow; rejection
is a recorded terminal outcome. Every decision notifies the owner and is audited.

## SECURITY
- Hashed session tokens, 12-hour expiry, revocation on logout and deletion.
- scrypt password verification on the Node runtime.
- Zod validation on every mutating route.
- Rate limits on login, demo sign-in, chat and export.
- Permission failures write a security audit event.
- CSP, httpOnly cookies and same-origin credentials on the Node runtime.
- User data export (JSON), memory correction/deletion and account deletion.

## DELIVERABLES
- Working Node runtime and a static browser runtime using the same API layer.
- All 13 public routes reachable without login.
- Tests for auth, RBAC, org isolation, case/document/task flows, AI, agents,
  memory, workflows, approvals, audit, prompt-injection input and invalid input.
- README + docs covering setup, architecture, roles, data, AI, limitations,
  deployment and an honest test report.
- No secrets committed. Synthetic data only.

## ACCEPTANCE CRITERIA
- A judge can open /app and use the product without credentials.
- A second account cannot read the first account's private case.
- A CV improvement is applied only after approval and appears in the audit trail.
- A workflow pauses at an approval gate and resumes after a decision.
- The assistant answers from the user's records and shows sources.
- Every page states what is implemented, simulated, planned or unverified.
- Typecheck and production build pass; tests are reported honestly.
`;

const CHECKLIST = [
  'All 13 public routes reachable with no login wall.',
  'Server-side role checks and organization isolation verified by tests.',
  'Second immigrant account cannot read the first account’s private case.',
  'CV improvement gated behind approval and recorded in audit.',
  'Workflow pauses at approval and resumes after decision.',
  'Assistant answers from authorized records and shows sources.',
  'AI, OCR, listings and unavailable integrations clearly labelled.',
  'No attorney impersonation, eligibility decision or invented deadline.',
  'English + Bangla interface support.',
  'Typecheck and production build pass.',
  'README + docs include limitations and an honest test report.',
];

export default function Prompt() {
  const { push } = useToast();
  const [copied, setCopied] = useState(false);
  const wordCount = useMemo(() => PROMPT.trim().split(/\s+/).length, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROMPT);
      setCopied(true);
      push({ title: 'Brief copied', description: 'The master prompt is on your clipboard.', tone: 'success' });
      setTimeout(() => setCopied(false), 2200);
    } catch {
      push({ title: 'Copy failed', description: 'Select the text manually instead.', tone: 'danger' });
    }
  };

  return (
    <div>
      <PublicHero
        eyebrow="Master prompt · The build brief"
        title="The brief this product was built against."
        description="A consolidated, implementation-level brief for Digonto. It is reproduced here so judges can compare the promise with the working system — including the honesty rules and acceptance criteria."
      >
        <Button variant="primary" size="md" onClick={copy} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
          {copied ? 'Copied' : 'Copy brief'}
        </Button>
        <Link to="/docs" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Read the docs <ArrowRight className="h-4 w-4" />
        </Link>
      </PublicHero>

      <Section
        eyebrow="Context"
        title="Why the brief is public"
        description="A product that claims to be honest should expose the standard it is judged against. This is also the fastest way for a reviewer to see the scope."
      >
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { icon: FileCode2, title: 'Implementation-level', body: 'The brief names routes, roles, systems, data entities, AI pipeline stages and acceptance criteria — not just a vision statement.' },
            { icon: ShieldCheck, title: 'Honesty rules included', body: 'The four status labels and the legal safeguards are part of the brief, so overclaiming is a failure against the brief itself.' },
            { icon: Sparkles, title: 'Judge-first', body: 'No login wall, a guided demo, a public audit trail and explicit limitations are requirements, not extras.' },
          ].map((c) => (
            <Card key={c.title} className="p-4">
              <c.icon className="h-4 w-4 text-accent" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink">{c.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{c.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section className="pt-2">
        <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-accent" />
                <span className="mono text-2xs text-ink-dim">master-prompt.md</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-2xs text-ink-faint">{wordCount} words</span>
                <Button size="sm" variant="ghost" onClick={copy} icon={copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
            <pre className="max-h-[46rem] overflow-auto whitespace-pre-wrap break-words px-4 py-3 font-mono text-[0.6875rem] leading-relaxed text-ink-muted">
              {PROMPT}
            </pre>
          </Card>

          <div className="space-y-3">
            <Card>
              <CardHeader title="Acceptance checklist" subtitle="What a judge should be able to verify." icon={<Check className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {CHECKLIST.map((c) => (
                  <li key={c} className="flex items-start gap-2 px-4 py-2 text-2xs leading-relaxed text-ink-muted">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> {c}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-4">
              <p className="label mb-1.5">How to use this page</p>
              <ol className="space-y-1.5 text-2xs leading-relaxed text-ink-muted">
                <li>1. Read the honesty rules and acceptance criteria first.</li>
                <li>2. Open /presentation and follow the eight scenes.</li>
                <li>3. Open /app and perform an approval yourself.</li>
                <li>4. Compare the result with /audit and /docs.</li>
              </ol>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <Badge tone="success">Working demo</Badge>
                <Badge tone="warn">AI simulated</Badge>
                <Badge tone="info">Hosted services planned</Badge>
              </div>
            </Card>

            <Card className="p-4">
              <p className="label mb-1.5">Scope note</p>
              <p className="text-2xs leading-relaxed text-ink-muted">
                This brief is the consolidated specification used for the implementation in this repository. It is intentionally explicit about what was
                not built. The product, not this text, is the deliverable.
              </p>
            </Card>
          </div>
        </div>
      </Section>

      <Section className="pb-12">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-navy-900 px-4 py-3 text-xs text-ink-muted">
          <span>Next: inspect the implementation and the honest test report.</span>
          <div className="flex gap-2">
            <Link to="/architecture" className="inline-flex items-center gap-1 text-accent hover:underline">Architecture <ArrowRight className="h-3 w-3" /></Link>
            <Link to="/docs" className="inline-flex items-center gap-1 text-accent hover:underline">Documentation <ArrowRight className="h-3 w-3" /></Link>
          </div>
        </div>
      </Section>
    </div>
  );
}
