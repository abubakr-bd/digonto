import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookMarked, CheckCircle2, ChevronRight, CircleDashed, Code2, Database, FlaskConical,
  Globe2, Layers, Lock, Rocket, Server, ShieldCheck, Sparkles, Terminal, Users,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, CardHeader, Table, Tabs, Td, Th } from '../../components/ui';
import { PUBLIC_ROUTES } from '../../lib/nav';
import { cn } from '../../lib/format';

const FEATURES: Array<[string, string, string, string]> = [
  ['Journey stages, milestones, goals and tasks', 'IMPLEMENTED', 'Shared API + SQLite schema; create/complete tasks verified', '/app/journey'],
  ['Immigration cases, checklists and notes', 'IMPLEMENTED', 'Ownership/assignment checks; readiness computed from checklist', '/app/cases'],
  ['Documents, metadata, expiry and review', 'IMPLEMENTED', 'Upload metadata, review gate, soft delete, audit', '/app/documents'],
  ['Simulated document extraction', 'SIMULATED', 'Confidence-scored fields; ambiguous values require review', '/app/documents'],
  ['Career profile, CV suggestions and approvals', 'IMPLEMENTED', 'CV update applied only after approval', '/app/career'],
  ['Credential assessment checklist', 'IMPLEMENTED', 'No equivalency outcome is asserted', '/app/credentials'],
  ['Language plan and progress', 'IMPLEMENTED', 'Courses, lessons and completion state', '/app/language'],
  ['Housing preferences and synthetic listings', 'SIMULATED', 'Listings are labelled synthetic; no live availability', '/app/housing'],
  ['Benefits catalogue with official sources', 'IMPLEMENTED', 'Jurisdiction + source + date; no eligibility decisions', '/app/benefits'],
  ['Community services, referrals and events', 'IMPLEMENTED', 'Referral approval gate; event registration', '/app/community'],
  ['Seven specialist agents + orchestration', 'IMPLEMENTED', 'Fixed tool scopes; deterministic pipeline', '/app/agents'],
  ['Assistant language generation', 'SIMULATED', 'Template composer grounded in records; no hosted LLM', '/app'],
  ['Sourced knowledge search (FTS5)', 'IMPLEMENTED', 'Curated sources with verification date', '/app/knowledge'],
  ['Five approval-gated workflows', 'IMPLEMENTED', 'Run, pause, resume and audit', '/app/automations'],
  ['Role portals (professional/nonprofit/recruiter)', 'IMPLEMENTED', 'Server-side role checks and org scope', '/app/portal'],
  ['Admin console (users/audit/sources)', 'IMPLEMENTED', 'Platform/org admin roles; role changes audited', '/app/admin'],
  ['Memory, export and account deletion', 'IMPLEMENTED', 'User-visible memory; JSON export; session revocation', '/app/settings'],
  ['English + Bangla interface', 'IMPLEMENTED', 'Navigation and key journey labels', '/app'],
  ['Postgres schema + RLS policies', 'REFERENCE', 'Shipped in /db; not exercised against live Postgres', '/data'],
  ['Hosted LLM, OCR, email, maps, live feeds', 'PLANNED', 'No credentials available; deterministic fallbacks used', '/docs'],
  ['Payments / billing', 'PLANNED', 'Not implemented', '/docs'],
  ['Independent security audit / pen test', 'NOT RUN', 'No certification claimed', '/security'],
  ['Production load / accessibility audit', 'NOT RUN', 'Not performed in this build', '/docs'],
];

const STATUS_TONE: Record<string, 'success' | 'warn' | 'info' | 'neutral' | 'danger'> = {
  IMPLEMENTED: 'success',
  SIMULATED: 'warn',
  REFERENCE: 'info',
  PLANNED: 'info',
  'NOT RUN': 'danger',
};

export default function Docs() {
  const [tab, setTab] = useState('start');

  return (
    <div>
      <PublicHero
        eyebrow="Documentation · Product, technical and limitations"
        title="Everything a reviewer needs, including what is missing."
        description="Setup, feature status, routes, roles, data, AI, testing, deployment and limitations. If a claim is not supported by the implementation, it is marked here."
      >
        <Link to="/prompt" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Master brief <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/architecture" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Architecture
        </Link>
      </PublicHero>

      <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { key: 'start', label: 'Quick start' },
            { key: 'features', label: 'Feature status' },
            { key: 'routes', label: 'Routes & roles' },
            { key: 'ai', label: 'AI & data' },
            { key: 'testing', label: 'Testing' },
            { key: 'limits', label: 'Limitations' },
            { key: 'deploy', label: 'Deployment' },
          ]}
        />
      </div>

      {tab === 'start' ? (
        <Section className="pt-5">
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-4">
              <Card>
                <CardHeader title="Run it locally" subtitle="Node 24+ is required for node:sqlite." icon={<Terminal className="h-4 w-4" />} />
                <div className="space-y-3 p-4">
                  <pre className="overflow-x-auto rounded-lg border border-line/70 bg-navy-950 p-3 font-mono text-2xs leading-relaxed text-ink-muted">{`# install dependencies
npm install

# typecheck + production build
npm run typecheck
npm run build

# start the Node API + SPA on http://localhost:4173
npm run start

# run the shared test suite
npm test`}</pre>
                  <p className="text-xs leading-relaxed text-ink-muted">
                    On Windows PowerShell, invoke npm through <span className="mono text-ink-dim">cmd /c "npm run start"</span> if script execution is
                    blocked by policy.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {[
                      ['npm run dev', 'Vite dev server + tsx watch API'],
                      ['npm run build', 'Typecheck then Vite production build'],
                      ['npm run start', 'Express server on port 4173'],
                      ['npm test', 'Shared API test suite'],
                    ].map(([cmd, desc]) => (
                      <div key={cmd} className="rounded-lg border border-line/60 bg-navy-900 px-2.5 py-2">
                        <p className="mono text-2xs text-accent-light">{cmd}</p>
                        <p className="mt-0.5 text-2xs text-ink-faint">{desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>

              <Card>
                <CardHeader title="Demo access" subtitle="No credentials are required for the public judge routes." icon={<Users className="h-4 w-4" />} />
                <div className="p-4">
                  <p className="text-xs leading-relaxed text-ink-muted">
                    Opening <span className="mono text-ink-dim">/app</span> automatically starts the immigrant demo session. Persona switching is available
                    in the account menu. The demo password for the seeded accounts is <span className="mono text-accent-light">Digonto2026!</span> on the
                    Node runtime; the browser runtime uses demo sign-in only.
                  </p>
                  <div className="mt-3 overflow-x-auto">
                    <Table>
                      <thead><tr><Th>Persona</Th><Th>Email</Th><Th>Purpose</Th></tr></thead>
                      <tbody>
                        {[
                          ['Immigrant', 'nusrat@demo.digonto.app', 'Primary story'],
                          ['Authorized Professional', 'farhan@demo.digonto.app', 'Assigned cases'],
                          ['Nonprofit Case Worker', 'ayesha@demo.digonto.app', 'Referrals and events'],
                          ['Recruiter / Employer', 'daniel@demo.digonto.app', 'Consented applications'],
                          ['Organization Admin', 'priya@demo.digonto.app', 'Org audit and sources'],
                          ['Platform Admin', 'admin@demo.digonto.app', 'Roles and platform metrics'],
                          ['Isolation test', 'rafiq@demo.digonto.app', 'Private second account'],
                        ].map(([role, email, purpose]) => (
                          <tr key={email}><Td><span className="text-2xs text-ink-dim">{role}</span></Td><Td><span className="mono text-2xs">{email}</span></Td><Td><span className="text-2xs">{purpose}</span></Td></tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                </div>
              </Card>
            </div>

            <div className="space-y-3">
              <Card className="p-4">
                <div className="flex items-center gap-2"><Rocket className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Two runtimes</h3></div>
                <ul className="mt-2 space-y-2 text-2xs leading-relaxed text-ink-muted">
                  <li><span className="font-medium text-ink-dim">Node:</span> authoritative local runtime, node:sqlite, scrypt auth, cookies, CSP.</li>
                  <li><span className="font-medium text-ink-dim">Browser:</span> same shared API compiled with sql.js WASM, IndexedDB persistence, public static demo.</li>
                </ul>
                <p className="mt-2 text-2xs text-ink-faint">The runtime badge appears on every public page and in the workspace status bar.</p>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Language</h3></div>
                <p className="mt-2 text-2xs leading-relaxed text-ink-muted">
                  Switch to Bangla in the workspace account menu or Settings. Navigation, stage names and key journey labels switch language. Assistant
                  answers follow the language of the prompt.
                </p>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-ok" /><h3 className="text-sm font-semibold text-ink">Safe to explore</h3></div>
                <p className="mt-2 text-2xs leading-relaxed text-ink-muted">
                  All people, cases, documents, listings and events are synthetic. Do not enter real personal, immigration or financial data.
                </p>
              </Card>
            </div>
          </div>
        </Section>
      ) : null}

      {tab === 'features' ? (
        <Section className="pt-5">
          <Card>
            <CardHeader title="Feature status" subtitle="The same four labels used in the product. No capability is unlabelled." icon={<Layers className="h-4 w-4" />} />
            <Table>
              <thead><tr><Th>Capability</Th><Th>Status</Th><Th>Evidence / note</Th><Th>Route</Th></tr></thead>
              <tbody>
                {FEATURES.map(([name, status, note, route]) => (
                  <tr key={name}>
                    <Td><span className="text-xs text-ink-dim">{name}</span></Td>
                    <Td><Badge tone={STATUS_TONE[status] ?? 'neutral'}>{status}</Badge></Td>
                    <Td><span className="text-2xs leading-relaxed">{note}</span></Td>
                    <Td><Link to={route} className="mono text-2xs text-accent hover:underline">{route}</Link></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </Section>
      ) : null}

      {tab === 'routes' ? (
        <Section className="pt-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Public routes" subtitle="Thirteen routes, no login wall." icon={<Globe2 className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {PUBLIC_ROUTES.map((r) => (
                  <li key={r.to} className="flex items-start gap-2 px-4 py-2.5">
                    <r.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <div className="min-w-0 flex-1">
                      <Link to={r.to} className="text-xs font-medium text-ink hover:text-accent-light">{r.label}</Link>
                      <p className="text-2xs text-ink-faint">{r.desc}</p>
                    </div>
                    <span className="mono shrink-0 text-2xs text-ink-faint">{r.to}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <div className="space-y-3">
              <Card>
                <CardHeader title="Workspace routes" subtitle="Protected by the API; the UI also hides unavailable navigation." icon={<Lock className="h-4 w-4" />} />
                <div className="flex flex-wrap gap-1.5 p-4">
                  {['/app', '/app/journey', '/app/cases', '/app/documents', '/app/career', '/app/credentials', '/app/language', '/app/housing', '/app/benefits', '/app/community', '/app/agents', '/app/knowledge', '/app/automations', '/app/approvals', '/app/portal', '/app/admin', '/app/settings'].map((r) => (
                    <Link key={r} to={r} className="mono rounded border border-line/60 bg-navy-900 px-1.5 py-0.5 text-[0.625rem] text-ink-muted hover:text-accent">{r}</Link>
                  ))}
                </div>
              </Card>
              <Card>
                <CardHeader title="Role boundaries" subtitle="Enforced server-side." icon={<ShieldCheck className="h-4 w-4" />} />
                <ul className="space-y-1.5 p-4 text-2xs leading-relaxed text-ink-muted">
                  <li>• Case reads require ownership or assignment.</li>
                  <li>• Recruiters see only consented, shared applications.</li>
                  <li>• Organization admins are scoped to their organization.</li>
                  <li>• Platform admin does not read private case content by role.</li>
                  <li>• Role changes are platform-admin only and audited.</li>
                </ul>
                <div className="border-t border-line/60 px-4 py-2">
                  <Link to="/security" className="inline-flex items-center gap-1 text-2xs text-accent hover:underline">Full RBAC matrix <ChevronRight className="h-3 w-3" /></Link>
                </div>
              </Card>
            </div>
          </div>
        </Section>
      ) : null}

      {tab === 'ai' ? (
        <Section className="pt-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="The AI contract" subtitle="A real pipeline, a simulated composer." icon={<Sparkles className="h-4 w-4" />} />
              <ol className="divide-y divide-line/50">
                {[
                  ['Intent', 'Classify into a supported intent; fall back safely.'],
                  ['Permission', 'Resolve role and scope before loading anything.'],
                  ['Context', 'Load only records the user can already read.'],
                  ['Agent', 'Select one of seven agents with fixed tools.'],
                  ['Knowledge', 'Retrieve sourced guidance by jurisdiction.'],
                  ['Compose', 'Generate from templates grounded in the records.'],
                  ['Validate', 'Check for eligibility claims and invented facts.'],
                  ['Approve', 'Create an approval request for consequential actions.'],
                  ['Audit', 'Record the trace, sources and decision.'],
                ].map(([title, text], i) => (
                  <li key={title} className="flex items-start gap-2 px-4 py-2 text-2xs leading-relaxed text-ink-muted">
                    <span className="mono flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line bg-navy-900 text-[0.5625rem] text-accent-light">{i + 1}</span>
                    <span><span className="font-medium text-ink-dim">{title}:</span> {text}</span>
                  </li>
                ))}
              </ol>
            </Card>
            <div className="space-y-3">
              <Card className="p-4">
                <div className="flex items-center gap-2"><Database className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Data model</h3></div>
                <p className="mt-2 text-2xs leading-relaxed text-ink-muted">
                  47 tables plus an FTS5 index. Cases, documents, tasks, applications, referrals, conversations, approvals and audit events share one
                  schema. The Postgres reference with RLS lives in /db.
                </p>
                <Link to="/data" className="mt-2 inline-flex items-center gap-1 text-2xs text-accent hover:underline">Open the data model <ArrowRight className="h-3 w-3" /></Link>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2"><Code2 className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Project layout</h3></div>
                <pre className="mt-2 overflow-x-auto rounded-lg border border-line/60 bg-navy-950 p-2.5 font-mono text-[0.625rem] leading-relaxed text-ink-muted">{`shared/   schema, db, auth, api, agents, workflows, seed
server/   Express entry + Node crypto/db adapters
web/      React app, public pages, workspace pages
db/       Postgres schema + RLS reference
docs/     architecture, testing, limitations
tests/    shared API test suite`}</pre>
              </Card>
            </div>
          </div>
        </Section>
      ) : null}

      {tab === 'testing' ? (
        <Section className="pt-5">
          <div className="mb-4 rounded-xl border border-ok/30 bg-ok/[0.06] px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">Latest local run: 60 / 60 PASS · 0 FAIL</p>
              <Badge tone="success">npm test</Badge>
            </div>
            <p className="mt-1 text-2xs leading-relaxed text-ink-muted">
              Windows · Node 24.19 · TypeScript 5.6 · node:sqlite (SQLite 3.53.3). The suite runs the shared API against an in-memory database using the
              same handlers as the Node server and the browser demo. The full ledger is in <span className="mono text-ink-dim">docs/testing.md</span>.
            </p>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader title="What the test suite covers" subtitle="Run with npm test. Results are reported as PASS / FAIL / NOT RUN." icon={<FlaskConical className="h-4 w-4" />} />
              <div className="grid gap-2 p-4 sm:grid-cols-2">
                {[
                  'Demo and password login',
                  'Session resolution and logout',
                  'Invalid credentials and invalid input',
                  'Role-based access (403 paths)',
                  'Organization and case isolation',
                  'Journey and task mutations',
                  'Case creation and checklist updates',
                  'Document upload, review and delete',
                  'AI chat and next-step grounding',
                  'Agent registry and execution trace',
                  'Memory create, correct and delete',
                  'Workflow run, approval pause and resume',
                  'Approval decision effects',
                  'Audit event creation',
                  'Prompt-injection input handling',
                  'Export and account deletion',
                ].map((x) => (
                  <div key={x} className="flex items-start gap-1.5 text-2xs leading-relaxed text-ink-muted">
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> {x}
                  </div>
                ))}
              </div>
              <p className="border-t border-line/60 px-4 py-2.5 text-2xs leading-relaxed text-ink-faint">
                All 60 cases above passed in the latest local run. The suite asserts status codes, response shapes and the actual state changes (for
                example, that a CV rewrite is not applied before approval).
              </p>
            </Card>
            <div className="space-y-3">
              <Card className="p-4">
                <p className="label mb-1.5">Honest reporting</p>
                <p className="text-2xs leading-relaxed text-ink-muted">
                  No test result is invented. If a case fails, it is listed as FAIL with the observed error. If a check requires a live external service
                  or a browser automation not present in this environment, it is listed as NOT RUN.
                </p>
              </Card>
              <Card className="p-4">
                <p className="label mb-1.5">Manual verification</p>
                <ul className="space-y-1.5 text-2xs leading-relaxed text-ink-muted">
                  <li>• All 13 public routes opened in Chromium with no console errors.</li>
                  <li>• All 18 workspace pages opened with no console errors.</li>
                  <li>• /app auto-entered the immigrant session on a clean profile.</li>
                  <li>• Persona switching changed the visible scope.</li>
                  <li>• CV approval applied only after a decision.</li>
                  <li>• Approval UI moved pending 3 → 2 with a success toast.</li>
                  <li>• Audit trail showed the resulting events.</li>
                </ul>
              </Card>
              <Card className="p-4">
                <div className="flex items-center gap-2"><CircleDashed className="h-4 w-4 text-warn" /><p className="text-xs font-semibold text-ink">Not run</p></div>
                <p className="mt-1.5 text-2xs leading-relaxed text-ink-muted">
                  No penetration test, load test, accessibility audit, cross-browser matrix or live Postgres RLS test has been performed.
                </p>
              </Card>
            </div>
          </div>
        </Section>
      ) : null}

      {tab === 'limits' ? (
        <Section className="pt-5">
          <div className="grid gap-3 md:grid-cols-2">
            {[
              { icon: Sparkles, title: 'AI is simulated', body: 'No hosted language model is connected. The orchestrator is real and deterministic; the response text is template-generated and labelled SIMULATED.' },
              { icon: Database, title: 'OCR is simulated', body: 'Extraction fields and confidence scores are synthetic. The human review gate is real.' },
              { icon: Globe2, title: 'Listings are synthetic', body: 'Jobs, housing, benefits and events are demo records. They do not represent live availability, vacancies or entitlements.' },
              { icon: Server, title: 'Browser data is local', body: 'The static demo stores data in IndexedDB. It is not a shared multi-tenant deployment.' },
              { icon: Lock, title: 'No production security audit', body: 'No penetration test, certification or legal review has been performed.' },
              { icon: Users, title: 'No real users or outcomes', body: 'No claim is made about real-world outcomes, approval rates or time savings.' },
              { icon: CircleDashed, title: 'Postgres is reference', body: 'Schema and RLS policies ship in /db but were not exercised against a live Postgres instance.' },
              { icon: Code2, title: 'Some integrations are planned', body: 'Email, maps, payments, live feeds and a hosted LLM are designed for but not connected.' },
            ].map((l) => (
              <Card key={l.title} className="p-4">
                <l.icon className="h-4 w-4 text-warn" />
                <h3 className="mt-1.5 text-sm font-semibold text-ink">{l.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{l.body}</p>
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {tab === 'deploy' ? (
        <Section className="pt-5">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Public static deployment" subtitle="GitHub Pages, built with a repository base path." icon={<Globe2 className="h-4 w-4" />} />
              <div className="space-y-2 p-4 text-xs leading-relaxed text-ink-muted">
                <p>The public build is a Vite static bundle. It uses the browser runtime (SQLite WASM) and requires no server secrets.</p>
                <pre className="overflow-x-auto rounded-lg border border-line/70 bg-navy-950 p-3 font-mono text-2xs leading-relaxed">{`VITE_BASE=/<repo>/ npm run build:static
# publish dist/ to the gh-pages branch
# copy dist/index.html to dist/404.html for SPA deep links`}</pre>
                <p>Deep links such as <span className="mono text-ink-dim">/presentation</span> rely on the SPA fallback file.</p>
              </div>
            </Card>
            <Card>
              <CardHeader title="Node reference deployment" subtitle="Verified locally on port 4173." icon={<Server className="h-4 w-4" />} />
              <div className="space-y-2 p-4 text-xs leading-relaxed text-ink-muted">
                <p>The Express server serves the built SPA and the shared API under <span className="mono text-ink-dim">/api</span>.</p>
                <pre className="overflow-x-auto rounded-lg border border-line/70 bg-navy-950 p-3 font-mono text-2xs leading-relaxed">{`npm run build
npm run start
# http://localhost:4173`}</pre>
                <p>Environment: <span className="mono text-ink-dim">DIGONTO_DB</span> for a file database, <span className="mono text-ink-dim">DIGONTO_DEMO=0</span> to disable demo sign-in.</p>
              </div>
            </Card>
          </div>
          <div className="mt-3 rounded-xl border border-warn/25 bg-warn/[0.05] px-4 py-3 text-xs leading-relaxed text-warn/90">
            No AI, Supabase, email, OCR, maps or payments credentials were available in this environment. No production hosting credential for the Node
            runtime was available either. The static public build is the judge-facing deployment.
          </div>
        </Section>
      ) : null}

      <Section className="pb-12 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/70 bg-navy-900 px-4 py-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5"><BookMarked className="h-3.5 w-3.5 text-accent" /> Documentation is part of the deliverable, not a footnote.</span>
          <div className="flex gap-2">
            <Link to="/prompt" className="inline-flex items-center gap-1 text-accent hover:underline">Master brief <ArrowRight className="h-3 w-3" /></Link>
            <Link to="/security" className="inline-flex items-center gap-1 text-accent hover:underline">Security <ArrowRight className="h-3 w-3" /></Link>
          </div>
        </div>
      </Section>
    </div>
  );
}
