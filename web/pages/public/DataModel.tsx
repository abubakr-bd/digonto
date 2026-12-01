import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Boxes, CheckCircle2, ChevronRight, Database, FileText, Fingerprint, GitBranch,
  KeyRound, Layers, Link2, Lock, RefreshCw, ShieldCheck, Sparkles, Trash2, Users,
} from 'lucide-react';
import { PublicHero, Section } from '../../components/PublicShell';
import { Badge, Card, CardHeader, Table, Td, Th } from '../../components/ui';

const DOMAINS = [
  {
    name: 'Identity & access',
    icon: KeyRound,
    tables: ['organizations', 'profiles', 'organization_members', 'sessions', 'user_preferences'],
    note: 'One profile per person. Organization membership is separate from role so a professional can move between organizations without rewriting history.',
  },
  {
    name: 'Journey & cases',
    icon: GitBranch,
    tables: ['journey_stages', 'journeys', 'milestones', 'user_goals', 'immigration_cases', 'case_assignments', 'case_notes', 'case_activities', 'tasks'],
    note: 'Cases are owned by a person and may be assigned to professionals. Notes carry a visibility scope; internal notes are never shown to the client.',
  },
  {
    name: 'Documents',
    icon: FileText,
    tables: ['documents', 'document_blobs', 'document_extractions', 'document_checklists'],
    note: 'Metadata is separate from bytes. Extraction fields carry confidence and a review flag; checklist items link a required document to its status.',
  },
  {
    name: 'Career & learning',
    icon: Sparkles,
    tables: ['career_profiles', 'employment_history', 'education_records', 'skills', 'job_listings', 'job_applications', 'credential_evaluations', 'language_courses', 'learning_progress'],
    note: 'Applications store consent and the organization the candidate shared with. Listings are marked synthetic at the row level.',
  },
  {
    name: 'Settlement',
    icon: Users,
    tables: ['housing_preferences', 'housing_listings', 'saved_housing', 'benefit_programs', 'saved_resources', 'nonprofit_services', 'referrals', 'community_events'],
    note: 'Benefits keep an official URL and source reference. Referrals move through an explicit approval state.',
  },
  {
    name: 'Knowledge',
    icon: Database,
    tables: ['knowledge_sources', 'knowledge_documents', 'knowledge_fts'],
    note: 'Every knowledge document belongs to a source with publisher, jurisdiction and verification date. FTS5 provides ranked search without exposing raw SQL.',
  },
  {
    name: 'Intelligence & automation',
    icon: Sparkles,
    tables: ['ai_agents', 'ai_conversations', 'ai_messages', 'agent_executions', 'memory_records', 'workflows', 'workflow_executions'],
    note: 'Messages store sources and context used. Executions store the trace. Memory is user-visible and soft-deleted.',
  },
  {
    name: 'Governance',
    icon: ShieldCheck,
    tables: ['approval_requests', 'notifications', 'audit_logs'],
    note: 'Approvals reference the target record and action. Audit logs are append-oriented and include actor role and metadata.',
  },
];

const CORE_TABLES = [
  ['profiles', 'Person, role, organization, language, demo flag, status', 'PK id; FK org_id; unique email', 'Never exposes password_hash'],
  ['sessions', 'Hashed session token, expiry and revocation', 'FK profile_id', '12-hour TTL; revoked on logout'],
  ['immigration_cases', 'Case title, category, jurisdiction, status, stage, owner', 'FK owner_id, org_id', 'Read requires ownership or assignment'],
  ['documents', 'File metadata, category, expiry, review state', 'FK owner_id, case_id', 'Bytes stored separately in document_blobs'],
  ['document_checklists', 'Required item, status, linked document', 'FK case_id, owner_id', 'Drives case readiness calculation'],
  ['tasks', 'Actionable item with priority, due date, source', 'FK profile_id, case_id', 'Created by user, agent or workflow'],
  ['job_applications', 'Application stage, match score, consent', 'FK profile_id, job_id, shared_with_org_id', 'Recruiter read requires consent'],
  ['credential_evaluations', 'Credential, provider, status, checklist JSON', 'FK profile_id', 'No equivalency outcome is stored as a decision'],
  ['knowledge_sources', 'Publisher, jurisdiction, official URL, verification', 'unique slug', 'Stale verification is reported'],
  ['knowledge_documents', 'Title, body, category, tags, official flag', 'FK source_id', 'Indexed in knowledge_fts'],
  ['ai_messages', 'Role, content, agent, sources, context, confidence', 'FK conversation_id', 'Sources and context are shown in the UI'],
  ['approval_requests', 'Action, target, payload, status, decision', 'FK profile_id, org_id', 'Decision resumes the target workflow'],
  ['audit_logs', 'Actor, role, action, entity, metadata, time', 'FK actor_id (nullable)', 'Append-oriented; public view withholds names'],
];

const FLOWS = [
  {
    title: 'Document upload → review',
    steps: ['Upload metadata + bytes', 'Simulated extraction with confidence', 'Ambiguous field flagged for review', 'Checklist item updated', 'Audit event written'],
    note: 'The review gate is real; the extractor is synthetic.',
  },
  {
    title: 'Case created → workflow',
    steps: ['Case row created', 'Checklist seeded from template', 'Missing items become tasks', 'Owner notified', 'Audit event written'],
    note: 'The workflow is triggered from the API, not from a cron job.',
  },
  {
    title: 'Assistant question → answer',
    steps: ['Intent detected', 'Permission and scope checked', 'Authorized context loaded', 'Knowledge retrieved', 'Answer validated and sources attached'],
    note: 'If the answer proposes an action, an approval request is created instead of applying it.',
  },
  {
    title: 'Approval → action',
    steps: ['Approval request created', 'Owner or org admin decides', 'Target workflow resumes', 'Notification sent', 'Audit event written'],
    note: 'Rejection is a valid terminal state and is recorded.',
  },
];

export default function DataModel() {
  return (
    <div>
      <PublicHero
        eyebrow="Data model · 47 tables + full-text search"
        title="One schema. Shared by every system and role."
        description="Digonto is not a collection of disconnected demos. Cases, documents, tasks, applications, referrals, conversations, approvals and audit events are linked by identifiers on a single schema — with server-side authorization around every read."
      >
        <Link to="/architecture" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-navy-950 hover:bg-accent-light">
          System architecture <ArrowRight className="h-4 w-4" />
        </Link>
        <Link to="/security" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink-dim hover:border-accent/50 hover:text-ink">
          Security & RLS
        </Link>
      </PublicHero>

      <Section
        eyebrow="Principles"
        title="Five rules the schema follows"
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[
            { icon: Fingerprint, title: 'One owner per record', body: 'Personal records carry owner_id. Organization visibility is granted through explicit assignment or consent — never assumed.' },
            { icon: Lock, title: 'Authorization is a query concern', body: 'Reads filter by ownership, assignment or organization scope in the API. The UI does not decide what is visible.' },
            { icon: Layers, title: 'Metadata separate from bytes', body: 'Document bytes live in a blob table so metadata queries, expiry alerts and checklists stay fast and auditable.' },
            { icon: RefreshCw, title: 'Soft delete where recovery matters', body: 'Documents, memory and profiles use deleted_at or status flags. Sessions are revoked rather than silently forgotten.' },
            { icon: Sparkles, title: 'Synthetic labels at row level', body: 'Listings, events, benefits and demo profiles carry explicit flags. The UI can label them without guessing.' },
            { icon: ShieldCheck, title: 'Append-oriented audit', body: 'Consequential actions write an audit row with actor role, entity and metadata. The public view withholds actor names.' },
          ].map((p) => (
            <Card key={p.title} className="p-4">
              <p.icon className="h-4 w-4 text-accent" />
              <h3 className="mt-1.5 text-sm font-semibold text-ink">{p.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{p.body}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Domains"
        title="Eight domains, linked by shared identifiers"
        description="The table groups below are the working schema. The Postgres reference in /db mirrors the same entities with row-level security policies."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {DOMAINS.map((d) => (
            <Card key={d.name} className="p-4">
              <div className="flex items-center gap-2">
                <span className="inline-flex rounded-lg border border-line bg-navy-900 p-1.5 text-accent"><d.icon className="h-3.5 w-3.5" /></span>
                <h3 className="text-sm font-semibold text-ink">{d.name}</h3>
                <Badge tone="neutral" className="ml-auto">{d.tables.length} tables</Badge>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {d.tables.map((t) => <span key={t} className="mono rounded border border-line/60 bg-navy-900 px-1.5 py-0.5 text-[0.625rem] text-ink-muted">{t}</span>)}
              </div>
              <p className="mt-2 text-2xs leading-relaxed text-ink-faint">{d.note}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Core dictionary"
        title="Thirteen tables that carry the story"
        description="A subset of the schema, chosen because these tables explain the product’s data model and its authorization boundaries."
      >
        <Card>
          <Table>
            <thead>
              <tr><Th>Table</Th><Th>Purpose</Th><Th>Keys / links</Th><Th>Protection</Th></tr>
            </thead>
            <tbody>
              {CORE_TABLES.map(([table, purpose, keys, protection]) => (
                <tr key={table}>
                  <Td><span className="mono text-2xs text-accent-light">{table}</span></Td>
                  <Td><span className="text-2xs leading-relaxed">{purpose}</span></Td>
                  <Td><span className="mono text-2xs text-ink-faint">{keys}</span></Td>
                  <Td><span className="text-2xs leading-relaxed">{protection}</span></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      </Section>

      <Section
        eyebrow="Relationships"
        title="The connective tissue, in one view"
        description="A simplified entity map. The schema itself contains the full set of foreign keys and indexes."
      >
        <Card className="p-4">
          <pre className="overflow-x-auto whitespace-pre text-2xs leading-relaxed text-ink-muted">{`organizations ──< organization_members >── profiles
                                            │
                    ┌───────────────────────┼───────────────────────┐
                    │                       │                       │
                 journeys                 sessions              user_preferences
                    │
              milestones, user_goals, tasks
                    │
             immigration_cases ──< case_assignments >── profiles
                    │
        ┌───────────┼────────────┬──────────────┐
        │           │            │              │
    documents   checklists   case_notes    case_activities
        │
 document_blobs, document_extractions

profiles ──< career_profiles ──< employment_history, education_records, skills
profiles ──< job_applications >── job_listings
profiles ──< credential_evaluations, learning_progress, saved_housing, saved_resources
profiles ──< referrals >── nonprofit_services
profiles ──< ai_conversations ──< ai_messages
profiles ──< memory_records, notifications, approval_requests

knowledge_sources ──< knowledge_documents ──> knowledge_fts
workflows ──< workflow_executions ──< approval_requests
audit_logs (append-oriented; actor, entity, metadata)`}</pre>
        </Card>
      </Section>

      <Section
        eyebrow="Data flows"
        title="Four flows worth tracing"
        description="Each flow crosses at least two systems and ends in an audit event."
      >
        <div className="grid gap-3 md:grid-cols-2">
          {FLOWS.map((f) => (
            <Card key={f.title} className="p-4">
              <h3 className="text-sm font-semibold text-ink">{f.title}</h3>
              <ol className="mt-2 space-y-1.5">
                {f.steps.map((s, i) => (
                  <li key={s} className="flex items-start gap-2 text-2xs leading-relaxed text-ink-muted">
                    <span className="mono flex h-4 w-4 shrink-0 items-center justify-center rounded border border-line bg-navy-900 text-[0.5625rem] text-accent-light">{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
              <p className="mt-2 border-t border-line/50 pt-2 text-2xs text-ink-faint">{f.note}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section
        eyebrow="Protection"
        title="What is stored, what is withheld"
        description="Data minimisation is a design constraint, not a slogan."
      >
        <div className="grid gap-3 md:grid-cols-3">
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-ink">Stored</h3>
            <ul className="mt-2 space-y-1.5 text-2xs leading-relaxed text-ink-muted">
              {['Profile, language, role and organization', 'Case and checklist state', 'Document metadata and optional bytes', 'Career, learning, housing and benefit records', 'Conversations with sources and context', 'Audit events and approvals'].map((x) => (
                <li key={x} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-ok" /> {x}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-ink">Withheld</h3>
            <ul className="mt-2 space-y-1.5 text-2xs leading-relaxed text-ink-muted">
              {['Password hashes in every API response and export', 'Raw session tokens after hashing', 'Internal case notes from clients', 'Candidate contact details from recruiters', 'Actor names from the public audit view', 'Other tenants’ records from every query'].map((x) => (
                <li key={x} className="flex items-start gap-1.5"><Lock className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> {x}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-4">
            <h3 className="text-sm font-semibold text-ink">User rights</h3>
            <ul className="mt-2 space-y-1.5 text-2xs leading-relaxed text-ink-muted">
              {['Export a JSON bundle of personal records', 'Correct or delete memory records', 'Clear or delete AI conversations', 'Change interface language', 'Request account deletion (revokes sessions)', 'Review approvals before action'].map((x) => (
                <li key={x} className="flex items-start gap-1.5"><Trash2 className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> {x}</li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="mt-3 rounded-xl border border-line/70 bg-navy-900 px-4 py-3 text-xs leading-relaxed text-ink-muted">
          <span className="font-medium text-ink-dim">Synthetic disclosure:</span> all people, organizations, cases, documents, listings, events and
          benefit entries in this demo are fictional or general public information. Do not enter real personal, immigration or financial data.
        </div>
      </Section>

      <Section className="pb-12">
        <Card>
          <CardHeader title="Production reference" subtitle="What ships in /db" icon={<Database className="h-4 w-4" />} />
          <ul className="divide-y divide-line/50">
            {[
              'Postgres schema mirroring the SQLite entities and constraints.',
              'Row-level security policies for profiles, cases, documents, applications, referrals and approvals.',
              'Organization-scoped policies for staff roles.',
              'Reference notes for migrating seed data and running the application with Supabase.',
            ].map((x) => (
              <li key={x} className="flex items-start gap-2 px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
                <ChevronRight className="mt-0.5 h-3 w-3 shrink-0 text-accent" /> {x}
              </li>
            ))}
          </ul>
        </Card>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-2xs text-ink-faint">
          <Badge tone="success">Implemented</Badge> SQLite schema + FTS5
          <Badge tone="info">Shipped reference</Badge> Postgres schema + RLS
          <Badge tone="neutral">Not exercised</Badge> live Postgres instance
          <Link to="/docs" className="ml-auto inline-flex items-center gap-1 text-accent hover:underline">Documentation <ArrowRight className="h-3 w-3" /></Link>
        </div>
      </Section>
    </div>
  );
}
