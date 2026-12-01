# Digonto

**Beyond Browsing. Beyond Boundaries.**

Digonto is a connected, AI-native immigrant success operating system built for the **ZTL 2026 Challenge 1**. It brings journey planning, immigration cases, documents, career, credentials, language, housing, benefits, community, specialist agents, workflows, approvals and governance onto one secure data model.

> All people, organizations, cases, documents, listings and events in this repository are **fictional and synthetic**. Do not enter real personal, immigration or financial data.

---

## What is real, what is simulated

| Area | Status | Notes |
| --- | --- | --- |
| Shared API, schema, RBAC, audit, workflows, approvals | **IMPLEMENTED** | One API layer runs on Node and in the browser |
| Seven specialist agents and the orchestration pipeline | **IMPLEMENTED** | Fixed tool scopes; deterministic pipeline |
| Assistant language generation | **SIMULATED** | Template composer grounded in the user's records; **no hosted LLM** |
| Document extraction / OCR | **SIMULATED** | Confidence-scored fields derived from metadata; human review gate is real |
| Job, housing, benefit and event records | **SYNTHETIC** | Labelled in the UI; no live availability |
| Postgres schema + RLS | **REFERENCE** | Shipped in `db/postgres/schema.sql`; not executed against live Postgres |
| Hosted LLM, email, maps, payments, live feeds | **PLANNED** | No credentials available in this environment |
| Penetration test, load test, accessibility audit | **NOT RUN** | No certification is claimed |

The UI labels every AI surface **SIMULATED** and every synthetic record. The final section of this README lists limitations explicitly.

---

## Quick start

Requires **Node 24+** (`node:sqlite` is built in).

```bash
npm install
npm run typecheck     # TypeScript, no emit
npm test              # shared API integration suite
npm run build         # typecheck + Vite production build
npm run start         # Express API + SPA on http://localhost:4173
```

On Windows PowerShell, if script execution is blocked:

```powershell
cmd /c "npm run start"
```

Other commands:

```bash
npm run dev           # Vite dev server + tsx watch API
npm run build:static  # Vite static build only (browser/WASM runtime)
```

---

## Public judge routes

Thirteen public routes, no login wall. The Judge Hub (`Ctrl+Shift+J`) links all of them.

| Route | Purpose |
| --- | --- |
| `/` | Landing page and product story |
| `/app` | Workspace; auto-enters the immigrant demo session |
| `/demo-user` | Guided immigrant persona (Nusrat Jahan) |
| `/demo-admin` | Guided platform-admin persona (Samira Chowdhury) |
| `/presentation` | Eight-scene guided walkthrough |
| `/pitchdeck` | Twelve-slide pitch |
| `/architecture` | System, data and agent design |
| `/data` | Data model and table inventory |
| `/security` | Threat model, RBAC matrix and responsible AI |
| `/admin` | Public-safe governance overview |
| `/audit` | Public-safe synthetic audit events |
| `/prompt` | The build brief |
| `/docs` | Product, technical, testing and limitations documentation |

Workspace routes live under `/app/*`: journey, cases, documents, career, credentials, language, housing, benefits, community, agents, knowledge, automations, approvals, portal, admin console and settings.

---

## Demo accounts

Demo sign-in is enabled by default. The seeded password is `Digonto2026!`.

| Persona | Email | Scope |
| --- | --- | --- |
| Immigrant | `nusrat@demo.digonto.app` | Primary story, three cases |
| Authorized Professional | `farhan@demo.digonto.app` | Assigned cases |
| Nonprofit Case Worker | `ayesha@demo.digonto.app` | Referrals and events |
| Recruiter / Employer | `daniel@demo.digonto.app` | Consented applications only |
| Organization Admin | `priya@demo.digonto.app` | Own organization |
| Platform Admin | `admin@demo.digonto.app` | Roles, sources, aggregate metrics |
| Isolation test | `rafiq@demo.digonto.app` | Private second immigrant account |

The browser/WASM runtime uses demo sign-in only. Password login is available on the Node runtime.

---

## Architecture at a glance

```
shared/   schema, db, auth, api, agents, workflows, seed
server/   Express entry + Node crypto/db adapters
web/      React app, public pages, workspace pages
db/       PostgreSQL schema + RLS reference
docs/     architecture, testing, limitations, deployment
tests/    shared API integration suite
```

- **One API layer.** `shared/api.ts` contains ~88 routes. The Node server and the browser demo call the same handlers.
- **Two runtimes.** Node uses `node:sqlite` with scrypt password hashing and httpOnly cookies. The static build uses `sql.js` (SQLite compiled to WASM) with IndexedDB persistence.
- **One schema.** `shared/schema.sql` defines 47 tables plus an FTS5 index. `db/postgres/schema.sql` mirrors it with PostgreSQL types and RLS policies.
- **Server-side authorization.** Role and organization scope are resolved from the session, never from a request body. Case reads require ownership or assignment; organization admins are scoped to their organization; platform admins have no blanket case-read access.
- **Approval gates.** Consequential actions (CV changes, referrals, workflow sends) pause for a human decision and are recorded in the audit trail.

See [`docs/architecture.md`](docs/architecture.md) for detail.

---

## AI contract

The assistant is a **real deterministic orchestration pipeline** with a **simulated language composer**:

1. Classify intent.
2. Resolve role and scope.
3. Load only records the user can already read.
4. Select one of seven specialist agents.
5. Retrieve sourced guidance by jurisdiction.
6. Compose a response from templates grounded in the records.
7. Validate against eligibility claims and invented facts.
8. Create an approval request for consequential actions.
9. Write an audit event with the trace, sources and decision.

No hosted language model is connected. The UI says so on every AI surface.

---

## Testing

`npm test` runs the shared API against an in-memory SQLite database using the same handlers as both runtimes.

**Latest local run: 60 / 60 PASS, 0 FAIL.** See [`docs/testing.md`](docs/testing.md) for the full ledger and the checks that were **NOT RUN**.

---

## Deployment

- **Node reference deployment:** `npm run build && npm run start` on port 4173. Verified locally.
- **Public static deployment:** `VITE_BASE=/<repo>/ npm run build:static`, publish `dist/` to GitHub Pages, and copy `index.html` to `404.html` for SPA deep links. The static build uses the browser/WASM runtime and needs no server secrets.

No production hosting credential for the Node runtime was available in this environment. See [`docs/deployment.md`](docs/deployment.md).

---

## Limitations

- AI text is simulated; no hosted model is connected.
- OCR is simulated; extraction values require human review.
- Listings and events are synthetic.
- The Postgres schema and RLS policies are a reference and have not been run against live Postgres.
- No penetration test, load test, accessibility audit or cross-browser matrix has been performed.
- The browser demo stores data locally in IndexedDB; it is not a shared multi-tenant service.
- No claim is made about real-world immigration outcomes, approval rates or time savings.

See [`docs/limitations.md`](docs/limitations.md).

---

## Legal and responsible-AI boundaries

Digonto does **not**:

- provide legal advice or impersonate an attorney;
- decide eligibility or predict an immigration outcome;
- invent deadlines, fees or amounts;
- translate a foreign GPA into an equivalency;
- send, submit or share anything consequential without a human approval.

Where guidance is shown, the jurisdiction, source and verification date are displayed. Official decisions belong to the administering agency, evaluator or regulator.

---

© 2026 Digonto — ZTL 2026 Challenge 1 entry. Synthetic demo data only.
