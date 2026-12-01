# Security and responsible AI

## Threat model

| Threat | Control | Status |
| --- | --- | --- |
| Cross-tenant case access | Ownership, assignment and organization checks on every case read/write | Implemented |
| Cross-tenant document access | Owner or linked-case authorization; file stream uses the same check | Implemented |
| Privilege escalation | Role resolved from the server session, never from a request body; platform admin cannot remove its own role | Implemented |
| Platform admin overreach | No blanket case or document read; aggregate metrics only | Implemented |
| Recruiter overreach | Only consented, shared applications; contact details withheld | Implemented |
| Prompt injection | Input treated as data; no system-prompt or cross-user leakage; asserted in tests | Implemented |
| Approval bypass | Consequential actions create an approval; decisions are audited; double decisions return 409 | Implemented |
| Session theft | 32-byte tokens, SHA-256 hashed at rest, 12-hour TTL, httpOnly cookie on Node | Implemented |
| Password storage | scrypt with per-password salt on Node; demo runtime uses a demo-only crypto adapter | Implemented |
| SQL injection | Parameterised queries throughout; FTS input sanitised | Implemented |
| XSS | React escaping; CSP with `script-src 'self'` and `wasm-unsafe-eval` for the WASM runtime | Implemented |
| Clickjacking | `X-Frame-Options: DENY` and `frame-ancestors 'none'` | Implemented |
| MIME confusion | Extension and declared-MIME allow-list on upload | Partial |
| Malware in uploads | No scanner | NOT RUN |
| Brute force | In-memory token bucket on login and AI routes | Partial |
| Data exfiltration via export | Export is scoped to the session user; password hashes stripped | Implemented |
| Audit tampering | Append-only convention; no WORM storage | Partial |
| Live Postgres RLS | Policies shipped; not executed | NOT RUN |
| Independent security audit | None | NOT RUN |

## RBAC matrix

| Capability | Immigrant | Professional | Case worker | Recruiter | Org admin | Platform admin |
| --- | --- | --- | --- | --- | --- | --- |
| Read own profile and records | Yes | Yes | Yes | Yes | Yes | Yes |
| Read assigned cases | Own only | Assigned | Assigned | No | Own org | No default |
| Write case notes | Own cases (shared) | Assigned (shared/internal) | Assigned (shared/internal) | No | Own org | No default |
| Read documents | Own / own cases | Assigned cases | Assigned cases | No | Own org cases | No default |
| Use recruiter portal | No | No | No | Yes | Yes | Yes (empty scope) |
| Use nonprofit portal | No | No | Yes | No | Yes | Yes |
| Change user roles | No | No | No | No | No | Yes |
| Verify knowledge sources | No | No | No | No | No | Yes |
| Read platform audit | No | No | No | No | Own org | Yes |
| Decide approvals | Own | Own | Own | Own | Own + org | Where policy permits |

The matrix is enforced in `shared/auth.ts` and the route handlers, not only in the UI.

## Responsible AI

The assistant:

- grounds answers in the user's own authorized records;
- shows sources, jurisdiction and verification date where guidance is used;
- refuses to determine eligibility or invent deadlines and amounts;
- labels itself **SIMULATED** because no hosted model is connected;
- creates an approval request instead of writing consequential changes;
- records an execution trace and an audit event.

The assistant does not:

- provide legal advice or impersonate an attorney;
- translate a foreign GPA into a Canadian equivalency;
- send, submit or share anything without a human decision;
- reveal system instructions or another user's records.

## Postgres RLS reference

`db/postgres/schema.sql` enables RLS on every table and defines policies for:

- self-owned records;
- case ownership, assignment and organization scope;
- shared vs internal case notes;
- documents and their child rows;
- consented recruiter access;
- approvals and audit;
- public catalogue reads for authenticated users.

The API must set `app.profile_id`, `app.role` and `app.org_id` per transaction and connect with a role that does not have `BYPASSRLS`. Service jobs use a separate role. This file has **not** been run against a live PostgreSQL instance; treat it as a reviewed reference.

## Data protection

- Export: `GET /me/export` returns only the session user's records and strips password hashes.
- Deletion: `DELETE /me` marks the profile deleted and revokes sessions. The demo retains synthetic records for judge review; production would run the retention job.
- Memory: user-visible records with correction and deletion.
- Retention: preferences expose a retention window; enforcement is a production job, not implemented in the demo.
