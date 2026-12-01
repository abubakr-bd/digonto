# Limitations and honest status

This document lists what Digonto does **not** do. It is part of the deliverable.

## AI

- **No hosted language model is connected.** The orchestration pipeline is real and deterministic; the response text is composed from templates grounded in the user's records. Every AI surface is labelled **SIMULATED**.
- Intent classification is pattern-based. It covers the supported intents well and falls back safely, but it is not a general-purpose classifier.
- Bangla support is template-based for key intents, not a live translation model.
- Confidence values are heuristic, not calibrated probabilities.

## Documents and OCR

- **OCR is simulated.** Extraction fields and confidence scores are derived from document metadata. The human review gate is real; no value is treated as confirmed until reviewed.
- Files are stored as base64 blobs in the demo database. Production would use object storage with encryption, malware scanning and signed URLs.
- There is no virus scanning, content disarm, or file-type sniffing beyond extension and declared MIME checks.

## Data and listings

- Jobs, housing, benefits, services and events are **synthetic**. They do not represent live availability, vacancies or entitlements.
- Benefit amounts and deadlines are deliberately omitted. Official sources, jurisdiction and verification dates are shown where guidance exists.
- No eligibility determination is made. Only the administering agency, evaluator or regulator can decide.

## Security and compliance

- **No penetration test, security certification or legal review has been performed.**
- The Postgres schema and RLS policies in `db/postgres/` are a **reference** and have not been executed against live PostgreSQL.
- The demo uses in-memory or file SQLite. It is not a hardened multi-tenant deployment.
- The browser demo stores data in IndexedDB on the local device. It is not shared between users.
- Sessions are 12-hour bearer tokens hashed at rest; there is no MFA, SSO, device binding or anomaly detection.
- Audit logs are append-only by convention in the demo; production would use WORM storage or an external sink.
- The anonymous `/audit/public` route is demo-only and must not be exposed in production.

## Product scope

- Payments, billing, e-signature, email delivery, SMS, calendar sync, maps and live translation are **PLANNED**, not implemented.
- The recruiter portal withholds candidate contact details by design; a production consent flow for releasing them is not built.
- There is no native mobile app.
- There is no offline conflict resolution beyond local IndexedDB persistence.
- The workspace is optimized for desktop; responsive behavior exists but was not device-tested.

## Verification status

| Check | Status |
| --- | --- |
| TypeScript typecheck | PASS |
| Production build | PASS |
| Shared API suite (60 tests) | PASS |
| 13 public routes in browser | PASS |
| 18 workspace pages in browser | PASS |
| AI + approval flow in browser | PASS |
| Live PostgreSQL / RLS | NOT RUN |
| Penetration test | NOT RUN |
| Load test | NOT RUN |
| Accessibility audit | NOT RUN |
| Cross-browser / mobile matrix | NOT RUN |
| Hosted integrations | NOT RUN |

## Legal boundaries

Digonto does not provide legal advice, does not impersonate an attorney, does not decide eligibility, and does not invent deadlines or amounts. It organises evidence, explains published steps, and routes consequential actions to a human. Where the product shows guidance, it shows the jurisdiction, source and verification date, and it says when a source is unverified.
