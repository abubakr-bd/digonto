import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown, ArrowRight, Bot, Boxes, CheckCircle2, ChevronRight, CircleDashed, Cloud, Database,
  FileCode2, Globe2, Layers, Lock, Network, Server, ShieldCheck, Sparkles, Users, Workflow,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, CardHeader, Table, Td, Th } from '../../components/ui';

const LAYERS = [
  {
    name: 'Experience',
    icon: Globe2,
    items: ['Public judge routes', 'Immigrant workspace', 'Role portals', 'Admin console', 'Right-hand Intelligence panel'],
    note: 'React 18 + Vite + Tailwind. The same components render against either runtime.',
  },
  {
    name: 'API contract',
    icon: Layers,
    items: ['~90 typed routes', 'Zod validation', 'Session resolution', 'RBAC + org scope', 'Audit middleware'],
    note: 'One shared TypeScript API layer in /shared. No business logic lives only in the UI.',
  },
  {
    name: 'Intelligence',
    icon: Bot,
    items: ['Intent detection', 'Authorized context loader', 'Agent selection', 'Knowledge retrieval', 'Approval + validation'],
    note: 'Deterministic rule-based orchestration. Labelled SIMULATED because no hosted LLM is connected.',
  },
  {
    name: 'Data',
    icon: Database,
    items: ['SQLite (node:sqlite)', 'SQLite WASM (sql.js)', '40+ tables + indexes', 'FTS5 knowledge search', 'Postgres schema + RLS in /db'],
    note: 'Same schema in both runtimes. The browser demo persists to IndexedDB.',
  },
  {
    name: 'Integrations',
    icon: Cloud,
    items: ['Hosted LLM — unavailable', 'OCR — simulated', 'Email — in-app only', 'Maps — text filters', 'Jobs / housing — synthetic'],
    note: 'Every unavailable integration is enumerated in /meta and surfaced in the admin console.',
  },
];

const REQUEST_STEPS = [
  { n: '01', title: 'Request', text: 'The client calls the shared API with a bearer token or same-origin cookie.' },
  { n: '02', title: 'Session', text: 'The token is hashed and matched to a live session; expiry and revocation are checked.' },
  { n: '03', title: 'Validation', text: 'The body and query are validated with Zod before any handler runs.' },
  { n: '04', title: 'Authorization', text: 'Role checks and organization scope run in the handler; case reads use ownership or assignment.' },
  { n: '05', title: 'Execution', text: 'The handler reads or writes the database and invokes agents/workflows where relevant.' },
  { n: '06', title: 'Audit', text: 'Consequential actions write an audit event with actor, entity and metadata.' },
  { n: '07', title: 'Response', text: 'The API returns typed JSON; the UI renders loading, empty and error states explicitly.' },
];

const AGENT_PIPELINE = [
  ['Intent', 'Classify the request into a supported intent. Unknown requests fall back to a grounded general answer.'],
  ['Permission', 'Resolve the role and scope. The agent receives only records the user can already read.'],
  ['Context', 'Load authorized journey, case, document, career and learning records.'],
  ['Agent', 'Select one of seven specialist agents with a fixed tool list.'],
  ['Knowledge', 'Retrieve sourced guidance by jurisdiction and category.'],
  ['Compose', 'Generate a structured answer from templates grounded in the loaded records.'],
  ['Validate', 'Check for eligibility claims, invented deadlines and unsupported sources.'],
  ['Approve', 'If the answer proposes a consequential action, create an approval request.'],
  ['Audit', 'Record the execution trace, sources and decision.'],
];

export default function Architecture() {
  return (
    <div>
      <PublicHero
        eyebrow="Architecture · System, data and agent design"
        title="One API. Two runtimes. No hidden mock layer."
        description="The public static build and the Node server run the same shared handlers against the same schema. This page explains the layers, the request lifecycle, the agent pipeline and the deployment topology — including what is not connected."
      >
        <Link to="/data" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          Inspect the data model <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/security" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Security model
        </Link>
      </PublicHero>

      <Section
        eyebrow="Layers"
        title="Five layers, one contract"
        description="The boundaries are deliberate: the UI never becomes the security boundary, and the intelligence layer never gets unrestricted database access."
      >
        <div className="space-y-2">
          {LAYERS.map((layer, i) => (
            <div key={layer.name}>
              <Card className="p-4">
                <div className="flex flex-wrap items-start gap-3">
                  <span className="inline-flex rounded-lg border border-accent/25 bg-accent/10 p-2 text-accent"><layer.icon className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink">{layer.name}</h3>
                      <span className="mono text-2xs text-ink-faint">layer {i + 1}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {layer.items.map((item) => (
                        <span key={item} className="rounded-md border border-line/70 bg-navy-900 px-1.5 py-0.5 text-2xs text-ink-muted">{item}</span>
                      ))}
                    </div>
                    <p className="mt-1.5 text-2xs leading-relaxed text-ink-faint">{layer.note}</p>
                  </div>
                </div>
              </Card>
              {i < LAYERS.length - 1 ? (
                <div className="flex justify-center py-1 text-ink-faint"><ArrowDown className="h-3.5 w-3.5" /></div>
              ) : null}
            </div>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Request lifecycle"
        title="Every protected read follows the same path"
        description="This is the sequence a request takes from the browser to the database and back — including the audit write."
      >
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {REQUEST_STEPS.map((s) => (
            <Card key={s.n} className="p-3.5">
              <span className="mono text-2xs text-accent-light">{s.n}</span>
              <h3 className="mt-1 text-xs font-semibold text-ink">{s.title}</h3>
              <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{s.text}</p>
            </Card>
          ))}
          <Card className="flex flex-col justify-center border-dashed p-3.5">
            <p className="text-2xs leading-relaxed text-ink-faint">
              Failures return typed errors. Permission failures also write a security audit event, so probing is visible.
            </p>
          </Card>
        </div>
      </Section>

      <Section
        eyebrow="Runtime duality"
        title="The same code runs in two places"
        description="The Node runtime is authoritative for local verification. The browser runtime powers the static public deployment. Both use the same API factory, schema and seed data."
      >
        <Card>
          <Table>
            <thead>
              <tr><Th>Concern</Th><Th>Node runtime</Th><Th>Browser runtime</Th></tr>
            </thead>
            <tbody>
              {[
                ['Database', 'node:sqlite, in-memory or file', 'sql.js WASM, persisted to IndexedDB'],
                ['Password hashing', 'scrypt via node:crypto', 'Demo sessions only; no password prompt required'],
                ['Session transport', 'httpOnly cookie + bearer token', 'Bearer token in localStorage'],
                ['API execution', 'Express route → shared handler', 'Direct shared handler call'],
                ['Use case', 'Local verification, tests, future server deploy', 'Public judge experience on static hosting'],
                ['Schema', 'shared/schema.sql', 'shared/schema.sql (imported with ?raw)'],
              ].map(([a, b, c]) => (
                <tr key={a}><Td className="text-xs font-medium text-ink">{a}</Td><Td className="text-2xs">{b}</Td><Td className="text-2xs">{c}</Td></tr>
              ))}
            </tbody>
          </Table>
        </Card>
        <div className="mt-3 rounded-xl border border-warn/25 bg-warn/[0.05] px-4 py-3 text-xs leading-relaxed text-warn/90">
          The browser runtime is a real client-side application, but it is still a demo: data is synthetic and stored locally. It is not a production
          multi-tenant deployment.
        </div>
      </Section>

      <Section
        eyebrow="Agent orchestration"
        title="A pipeline, not a prompt in a trench coat"
        description="The orchestrator is deterministic. It loads authorized context, selects an agent, retrieves sourced knowledge, validates the answer and pauses for approval when an action is consequential."
      >
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {AGENT_PIPELINE.map(([title, text], i) => (
            <Card key={title} className="p-3.5">
              <div className="flex items-center gap-2">
                <span className="mono flex h-5 w-5 items-center justify-center rounded border border-line bg-navy-900 text-[0.625rem] text-accent-light">{i + 1}</span>
                <h3 className="text-xs font-semibold text-ink">{title}</h3>
              </div>
              <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{text}</p>
            </Card>
          ))}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {[
            { icon: Lock, title: 'Fixed tool scopes', body: 'Agents can only call the listed read/write tools. No arbitrary SQL and no unrestricted code execution.' },
            { icon: Sparkles, title: 'Template generation', body: 'Response text is assembled from grounded templates. A hosted LLM can replace the composer without changing the pipeline.' },
            { icon: ShieldCheck, title: 'Policy validation', body: 'Answers are checked for eligibility claims, invented deadlines and unsupported sources before they are returned.' },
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
        eyebrow="Deployment"
        title="Static judge build, local Node verification"
        description="The only deployment credential available in this environment was GitHub. The public build is a static Vite bundle; the Node server is verified locally."
      >
        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="p-4">
            <div className="flex items-center gap-2"><Globe2 className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Public static build</h3></div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-muted">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> Vite build with a configurable base path for GitHub Pages.</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> SPA fallback via a 404.html copy so deep links resolve.</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> No server secrets in the bundle; demo mode only.</li>
            </ul>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2"><Server className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-ink">Node reference runtime</h3></div>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-muted">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> Express + httpOnly cookies + CSP + SPA fallback on port 4173.</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> scrypt password verification and hashed session tokens.</li>
              <li className="flex items-start gap-1.5"><CircleDashed className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> Not publicly hosted: no server hosting credential was available.</li>
            </ul>
          </Card>
        </div>
      </Section>

      <Section className="pb-12">
        <Card>
          <CardHeader title="Known constraints" subtitle="Architecture is only credible when the gaps are named." icon={<Boxes className="h-4 w-4" />} />
          <ul className="divide-y divide-line/50">
            {[
              'The AI composer is template-based, not a hosted language model. It is labelled SIMULATED everywhere.',
              'OCR extraction is synthetic and always requires human review; no real document AI is connected.',
              'Job and housing listings are synthetic. They do not represent live availability or vacancies.',
              'The browser demo stores data locally. Clearing site data resets it; it is not a shared multi-tenant environment.',
              'Postgres schema and RLS policies are shipped as production reference but were not exercised against a live Postgres instance.',
              'No legal review, accessibility certification, penetration test or production load test has been performed.',
            ].map((c) => (
              <li key={c} className="flex items-start gap-2 px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
                <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> {c}
              </li>
            ))}
          </ul>
        </Card>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-2xs text-ink-faint">
          <Badge tone="success">Implemented</Badge> shared API, RBAC, workflows, audit
          <Badge tone="warn">Simulated</Badge> AI composer, OCR, listings
          <Badge tone="info">Planned</Badge> hosted LLM, email, live feeds
          <Link to="/docs" className="ml-auto inline-flex items-center gap-1 text-accent hover:underline">Read the docs <ArrowRight className="h-3 w-3" /></Link>
        </div>
      </Section>
    </div>
  );
}
