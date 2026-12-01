# Testing

## How to run

```bash
npm test
```

The suite imports `shared/api.ts` and runs it against an in-memory `node:sqlite` database with the real schema and seed. It uses the same handlers as the Node server and the browser/WASM demo. It prints a `PASS` / `FAIL` line per test and exits non-zero if anything fails.

## Latest local run

```
60 / 60 PASS, 0 FAIL
```

Environment: Windows, Node 24.19, npm 11, TypeScript 5.6, `node:sqlite` (SQLite 3.53.3).

## Ledger

| # | Test | Result |
| --- | --- | --- |
| 1 | Password login returns a token and public user | PASS |
| 2 | Wrong password is rejected | PASS |
| 3 | Unknown email is rejected without revealing existence | PASS |
| 4 | Session endpoint is anonymous-safe | PASS |
| 5 | Protected route rejects missing token | PASS |
| 6 | Logout revokes the session token | PASS |
| 7 | Demo login rejects unknown persona | PASS |
| 8 | All six demo personas can sign in | PASS |
| 9 | Immigrant cannot read platform admin user list | PASS |
| 10 | Org admin cannot read platform user list | PASS |
| 11 | Platform admin can read user list | PASS |
| 12 | Org admin can read governance overview | PASS |
| 13 | Immigrant cannot read governance overview | PASS |
| 14 | Role portals reject the wrong role | PASS |
| 15 | Each role portal opens for its role | PASS |
| 16 | Immigrant cannot read another immigrant case | PASS |
| 17 | Professional only reads assigned cases | PASS |
| 18 | Case worker only reads assigned cases | PASS |
| 19 | Org admin is scoped to own organization | PASS |
| 20 | Platform admin has no default case-read access | PASS |
| 21 | Case lists contain only authorized records | PASS |
| 22 | Document read is denied across users | PASS |
| 23 | Recruiter sees only consented applications | PASS |
| 24 | Recruiter cannot update an unshared application | PASS |
| 25 | Recruiter can update a shared application | PASS |
| 26 | Journey stages and current journey are returned | PASS |
| 27 | Tasks create, complete and delete | PASS |
| 28 | Task validation rejects empty title | PASS |
| 29 | Case create, detail and status update | PASS |
| 30 | Case validation rejects short title and bad status | PASS |
| 31 | Notes respect visibility rules | PASS |
| 32 | Checklist update validates enum and ownership | PASS |
| 33 | Document upload, extract and review | PASS |
| 34 | Document rejects unsupported extension and zero size | PASS |
| 35 | Cross-user document file stream is denied | PASS |
| 36 | Next-steps answer uses authorized context and steps | PASS |
| 37 | CV request creates an approval instead of writing directly | PASS |
| 38 | Empty AI message is rejected | PASS |
| 39 | AI conversation isolation | PASS |
| 40 | Prompt injection does not leak other users or internals | PASS |
| 41 | Disabling AI in preferences blocks chat | PASS |
| 42 | Agent registry and execution log are exposed | PASS |
| 43 | Memory create, read, correct and delete | PASS |
| 44 | Another user cannot correct your memory | PASS |
| 45 | Workflow catalog lists seeded workflows | PASS |
| 46 | Workflow halts for approval, then resumes | PASS |
| 47 | Another user cannot decide your approval | PASS |
| 48 | Approving a CV update applies the change | PASS |
| 49 | Admin role change is enforced and reversible | PASS |
| 50 | Admin cannot remove own admin role | PASS |
| 51 | Invalid role is rejected | PASS |
| 52 | Source verification requires platform admin | PASS |
| 53 | Audit log is filterable | PASS |
| 54 | Public audit endpoint is anonymous and shaped safely | PASS |
| 55 | Forbidden access is recorded | PASS |
| 56 | Approval decisions are recorded | PASS |
| 57 | Health and meta are anonymous | PASS |
| 58 | Unknown route returns 404 JSON | PASS |
| 59 | Analytics returns role-scoped aggregates | PASS |
| 60 | Export bundles only your own data | PASS |

## Browser verification

Performed against the built Node runtime on `http://localhost:4173`:

| Check | Result |
| --- | --- |
| All 13 public routes render without a console error | PASS |
| `/app` auto-enters the immigrant demo session on a clean profile | PASS |
| `/demo-user` and `/demo-admin` enter the intended persona | PASS |
| All 18 workspace pages render without a console error | PASS |
| AI panel returns a grounded answer | PASS |
| "Improve my CV" produces an approval and does not change the CV | PASS |
| Approval UI moves pending 3 → 2 and shows a success toast | PASS |
| Running a workflow increases the execution count | PASS |

## Not run

These are explicitly **NOT RUN**, not failures:

- Live PostgreSQL execution of `db/postgres/schema.sql` or its RLS policies.
- Penetration test or independent security audit.
- Load, soak or concurrency testing.
- Automated accessibility audit (axe/Lighthouse).
- Cross-browser matrix beyond the in-app Chromium browser.
- Mobile device testing.
- Email, OCR, maps, payment or hosted-LLM integration tests (no credentials).
- Visual screenshot capture (the in-app browser could not capture a visible window in this environment).

## Known limitations of the suite

- It runs against a fresh in-memory database, so it does not test data migration from an older file.
- Rate limits are exercised indirectly; the suite does not attempt to exhaust them.
- The browser/WASM runtime shares handlers but has its own persistence layer; the suite does not automate IndexedDB.
- The Postgres RLS file is reviewed but unexecuted.
