# Architecture

## 1. The problem shape

Immigrant success is not a single workflow. It is a set of connected, high-stakes systems: an immigration journey, document evidence, credential recognition, career entry, language confidence, housing, benefits, community support, and the professionals and organizations who help. A tool that solves one slice forces the user to re-enter the same facts into the next slice, and loses the context that makes assistance safe.

Digonto is built as one operating system with seven connected systems:

| System | What it owns |
| --- | --- |
| **Journey** | Stages, milestones, goals, tasks |
| **Intelligence** | Specialist agents, orchestration, memory, sourced answers |
| **Agents** | Seven bounded agents with fixed tools |
| **Connect** | Professionals, nonprofits, recruiters, referrals, events |
| **Knowledge** | Official sources, jurisdiction, verification date, FTS |
| **Flow** | Approval-gated workflows and executions |
| **Shield** | RBAC, organization scope, audit, retention, export, deletion |

They share one schema and one authorization model.

## 2. One API, two runtimes

The core design decision is that the API is a library, not a server framework.

```
shared/api.ts        ~88 routes, validation, RBAC, audit
shared/agents.ts     orchestration pipeline + agent registry
shared/workflows.ts  typed workflow definitions and execution
shared/auth.ts       sessions, scrypt, canReadCase / canWriteCase / canReadDocument
shared/schema.sql    47 tables + FTS5
```

Two adapters call the same `createApi(driver, crypto, options)` factory:

- **Node** (`server/`): `node:sqlite` driver, Node `crypto.scrypt`, httpOnly `dg_session` cookie, CSP and security headers, SPA fallback, port 4173.
- **Browser** (`web/lib/sqljs.ts`): `sql.js` SQLite compiled to WASM, IndexedDB persistence, same handlers, same schema, same authorization rules.

This avoids a hidden mock layer. The public static demo is not a different product with fake responses; it is the same API running against a local database.

### Request lifecycle

```
UI → runtime.call(method, path, body, query)
   → Node: fetch /api/* → Express → api.handle(...)
   → Browser: api.handle(...) directly
   → resolveSession(token)
   → route match + Zod validation
   → requireUser / requireRole / requireCase / canRead*
   → handler reads and writes through SqlDriver
   → audit(...) writes an append-only event
   → JSON response
```

Errors are normalised. Internal errors never leak stack traces or SQL to the client.

## 3. Data model

`shared/schema.sql` defines 47 tables plus `knowledge_fts`. Major groups:

- **Identity and tenancy:** `organizations`, `profiles`, `organization_members`, `sessions`, `user_preferences`.
- **Journey:** `journey_stages`, `journeys`, `milestones`, `user_goals`, `tasks`.
- **Cases:** `immigration_cases`, `case_assignments`, `case_notes`, `case_activities`, `document_checklists`.
- **Documents:** `documents`, `document_blobs`, `document_extractions`.
- **Growth:** `career_profiles`, `employment_history`, `education_records`, `skills`, `job_listings`, `job_applications`, `credential_evaluations`, `language_courses`, `learning_progress`.
- **Settlement:** `housing_preferences`, `housing_listings`, `saved_housing`, `benefit_programs`, `saved_resources`, `nonprofit_services`, `referrals`, `community_events`.
- **Knowledge:** `knowledge_sources`, `knowledge_documents`, `knowledge_fts`.
- **Intelligence:** `ai_agents`, `ai_conversations`, `ai_messages`, `agent_executions`, `memory_records`.
- **Flow and Shield:** `workflows`, `workflow_executions`, `approval_requests`, `notifications`, `audit_logs`.

Every tenant-scoped row carries `owner_id` / `profile_id` and, where relevant, `org_id`. Foreign keys and CHECK constraints are enforced. Documents are soft-deleted. The full-text index is sanitised before querying so user input cannot inject FTS operators.

The PostgreSQL reference in `db/postgres/schema.sql` mirrors the same columns with `timestamptz`, `jsonb`, `boolean` and a generated `tsvector` index. RLS is enabled on every table. See `docs/security.md`.

## 4. Authorization

Authorization is resolved from the session on the server:

- `requireUser` — any authenticated session.
- `requireRole([...])` — explicit role allow-list.
- `requireCase(id, write)` — case must exist and pass `canReadCase` / `canWriteCase`.
- `canReadDocument` — owner, or a reader of the linked case.

Rules:

| Role | Case access | Notes |
| --- | --- | --- |
| Immigrant / demo | Own cases only | Internal notes are downgraded to shared |
| Professional | Assigned cases or explicit assignments | Can write assigned cases |
| Case worker | Assigned cases or explicit assignments | Organization-scoped portals |
| Recruiter | Consented, shared applications only | Contact details withheld |
| Org admin | Cases and records in own organization | No cross-organization access |
| Platform admin | No blanket case or document access | Roles, sources, aggregate metrics only |

Platform admin is deliberately **not** a master key. This is enforced in `shared/auth.ts` and in the Postgres RLS reference.

## 5. AI and agents

`shared/agents.ts` defines seven agents:

1. Community & Case Manager
2. Immigration Case Agent
3. Career Agent
4. Credential Agent
5. Language Agent
6. Housing Agent
7. Benefits Agent

Each agent has a role, a tool scope, an escalation rule and a version. The orchestrator selects an intent, checks permission, loads an authorized context, retrieves knowledge, composes a response, validates it, optionally creates an approval, and writes an execution trace.

The language composer is **simulated**. It is a deterministic template engine grounded in the user's own records. No hosted LLM is called. The UI labels every response and every panel **SIMULATED**, and `/health` reports `aiMode: simulated-rule-based`.

Prompt-injection input is treated as data. The orchestrator does not expose system instructions, other users' records or secrets; the test suite asserts this.

## 6. Workflows and approvals

`shared/workflows.ts` defines five typed workflows:

- case created → checklist comparison → missing-document tasks → notification;
- job saved → analyse → CV suggestions → approval → track;
- language goal → plan → practice tasks → progress;
- deadline → verify → remind → acknowledge;
- housing preferences → retrieve → compare → viewing approval.

A step marked `requiresApproval` halts execution and creates an `approval_requests` row. Approving resumes the remaining chain; rejecting cancels it. Both outcomes are audited. The same gate applies to CV rewrites and referrals.

## 7. Frontend

React 18 + TypeScript + Vite + Tailwind. React Query handles server state. The workspace uses a three-column shell: left navigation, central workspace, collapsible right AI panel. Public pages use a shared public shell and Judge Hub.

The **Digonto Signature** visual system uses navy surfaces, cyan accents, Inter, and a restrained status palette. Status labels (`IMPLEMENTED`, `SIMULATED`, `PLANNED`, `UNVERIFIED`, `NOT RUN`) are first-class UI elements, not footnotes.

English and Bangla are supported for navigation, stage names and key journey labels. Assistant answers follow the language of the prompt for supported intents.

## 8. Deliberate boundaries

- No legal advice, eligibility determination or invented deadline.
- No consequential action without human approval.
- No silent external send, payment or submission.
- No claim that simulated AI is a hosted model.
- No claim that synthetic listings are live.
- No production security certification.
