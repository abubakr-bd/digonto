import type { SqlDriver, Row } from './db';
import { nowIso, uid } from './db';
import type { CryptoPort } from './crypto';

export type Role =
  | 'immigrant'
  | 'professional'
  | 'case_worker'
  | 'recruiter'
  | 'org_admin'
  | 'platform_admin'
  | 'demo';

export const ROLE_LABELS: Record<Role, string> = {
  immigrant: 'Immigrant',
  professional: 'Authorized Professional',
  case_worker: 'Nonprofit Case Worker',
  recruiter: 'Recruiter / Employer',
  org_admin: 'Organization Admin',
  platform_admin: 'Platform Admin',
  demo: 'Demo User',
};

export const ALL_ROLES = Object.keys(ROLE_LABELS) as Role[];

export const CASE_STATUSES = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'WAITING_FOR_DOCUMENTS',
  'READY_FOR_REVIEW',
  'SUBMITTED',
  'UNDER_REVIEW',
  'ACTION_REQUIRED',
  'COMPLETED',
  'ON_HOLD',
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const APPLICATION_STATUSES = [
  'SAVED',
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'OFFER_RECEIVED',
  'REJECTED',
  'WITHDRAWN',
] as const;

export const DOCUMENT_CATEGORIES = [
  'identity',
  'passport',
  'immigration',
  'education',
  'employment',
  'financial',
  'housing',
  'language',
  'other',
] as const;

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  org_id: string | null;
  language: 'en' | 'bn';
  status: string;
  is_demo: number;
  org_name?: string | null;
}

export interface ApiContext {
  driver: SqlDriver;
  crypto: CryptoPort;
  user: SessionUser | null;
  token: string | null;
  ip?: string;
  userAgent?: string;
  demoMode: boolean;
}

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const err = {
  unauthorized: (m = 'Authentication required.') => new ApiError(401, 'UNAUTHORIZED', m),
  forbidden: (m = 'You do not have access to this resource.') => new ApiError(403, 'FORBIDDEN', m),
  notFound: (m = 'Resource not found.') => new ApiError(404, 'NOT_FOUND', m),
  badRequest: (m = 'Invalid request.') => new ApiError(400, 'BAD_REQUEST', m),
  conflict: (m = 'Conflict.') => new ApiError(409, 'CONFLICT', m),
  rateLimited: (m = 'Too many requests. Try again shortly.') => new ApiError(429, 'RATE_LIMITED', m),
};

/* ------------------------------- sessions ------------------------------- */

const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

export function createSession(
  driver: SqlDriver,
  crypto: CryptoPort,
  profileId: string,
  meta: { ip?: string; userAgent?: string } = {},
): { token: string; expiresAt: string } {
  const token = crypto.randomHex(32);
  const tokenHash = crypto.sha256Hex(token);
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  driver.run(
    `INSERT INTO sessions (id, token_hash, profile_id, created_at, expires_at, ip, user_agent)
     VALUES (?,?,?,?,?,?,?)`,
    [uid('ses'), tokenHash, profileId, createdAt, expiresAt, meta.ip ?? null, meta.userAgent ?? null],
  );
  return { token, expiresAt };
}

export function resolveSession(
  driver: SqlDriver,
  crypto: CryptoPort,
  token: string | null,
): SessionUser | null {
  if (!token) return null;
  const tokenHash = crypto.sha256Hex(token);
  const row = driver.get<Row>(
    `SELECT p.*, o.name AS org_name FROM sessions s
     JOIN profiles p ON p.id = s.profile_id
     LEFT JOIN organizations o ON o.id = p.org_id
     WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?`,
    [tokenHash, nowIso()],
  );
  if (!row) return null;
  if (row.status !== 'active') return null;
  return {
    id: row.id,
    email: row.email,
    full_name: row.full_name,
    role: row.role as Role,
    org_id: row.org_id,
    language: row.language,
    status: row.status,
    is_demo: row.is_demo,
    org_name: row.org_name ?? null,
  };
}

export function revokeSession(driver: SqlDriver, crypto: CryptoPort, token: string) {
  const tokenHash = crypto.sha256Hex(token);
  driver.run(`UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`, [
    nowIso(),
    tokenHash,
  ]);
}

export function requireUser(ctx: ApiContext): SessionUser {
  if (!ctx.user) throw err.unauthorized();
  return ctx.user;
}

export function requireRole(ctx: ApiContext, roles: Role[]): SessionUser {
  const user = requireUser(ctx);
  if (!roles.includes(user.role)) throw err.forbidden();
  return user;
}

/* ------------------------------- audit ------------------------------- */

export function audit(
  ctx: ApiContext,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {},
  orgIdOverride?: string | null,
) {
  ctx.driver.run(
    `INSERT INTO audit_logs (id, actor_id, actor_role, org_id, action, entity_type, entity_id, metadata_json, ip, user_agent, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [
      uid('aud'),
      ctx.user?.id ?? null,
      ctx.user?.role ?? 'anonymous',
      orgIdOverride ?? ctx.user?.org_id ?? null,
      action,
      entityType,
      entityId,
      JSON.stringify(metadata),
      ctx.ip ?? null,
      (ctx.userAgent ?? '').slice(0, 200) || null,
      nowIso(),
    ],
  );
}

/* --------------------------- authorization rules --------------------------- */

/** Returns true when `viewer` may read `caseRow`. Professionals/workers only see assigned or org-linked cases. */
export function canReadCase(
  driver: SqlDriver,
  viewer: SessionUser,
  caseRow: Row,
): boolean {
  if (caseRow.owner_id === viewer.id) return true;
  if (viewer.role === 'professional' || viewer.role === 'case_worker') {
    if (caseRow.assigned_professional_id === viewer.id) return true;
    const assignment = driver.get(
      `SELECT 1 AS ok FROM case_assignments WHERE case_id = ? AND profile_id = ?`,
      [caseRow.id, viewer.id],
    );
    if (assignment) return true;
  }
  if (viewer.role === 'org_admin' && viewer.org_id && caseRow.org_id === viewer.org_id) return true;
  return false;
}

export function canWriteCase(driver: SqlDriver, viewer: SessionUser, caseRow: Row): boolean {
  if (caseRow.owner_id === viewer.id) return true;
  if (caseRow.assigned_professional_id === viewer.id) return true;
  if (viewer.role === 'org_admin' && viewer.org_id && caseRow.org_id === viewer.org_id) return true;
  return false;
}

export function canReadDocument(driver: SqlDriver, viewer: SessionUser, doc: Row): boolean {
  if (doc.owner_id === viewer.id) return true;
  if (doc.case_id) {
    const c = driver.get<Row>(`SELECT * FROM immigration_cases WHERE id = ?`, [doc.case_id]);
    if (c && canReadCase(driver, viewer, c)) return true;
  }
  return false;
}

/** Rate limiting — in-memory token bucket keyed by profile+route. Sufficient for single-node demo. */
const buckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  b.count += 1;
  if (b.count > limit) throw err.rateLimited();
}
