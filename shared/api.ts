import { z } from 'zod';
import type { SqlDriver, Row } from './db';
import { uid, nowIso, parseJson, daysFromNow } from './db';
import type { CryptoPort } from './crypto';
import {
  ApiError,
  audit,
  canReadCase,
  canReadDocument,
  canWriteCase,
  createSession,
  err,
  rateLimit,
  requireRole,
  requireUser,
  resolveSession,
  revokeSession,
  type ApiContext,
  type SessionUser,
} from './auth';
import { seedDatabase } from './seed';
import {
  AGENT_REGISTRY,
  loadAuthorizedContext,
  knowledgeHealth,
  orchestrate,
} from './agents';
import { searchKnowledge } from './knowledge';
import { runWorkflow, resumeWorkflow, WORKFLOW_CATALOG } from './workflows';

/* --------------------------------- types --------------------------------- */

export interface ApiRequest {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  body?: any;
  token?: string | null;
  ip?: string;
  userAgent?: string;
}

export interface ApiResponse {
  status: number;
  body: any;
}

export const INTEGRATIONS = [
  { key: 'llm', name: 'Hosted language model / AI gateway', status: 'unavailable', fallback: 'Deterministic rule-based orchestration engine, labelled SIMULATED' },
  { key: 'supabase', name: 'Supabase (Postgres, Auth, Storage)', status: 'unavailable', fallback: 'SQL runtime with server-side RBAC + Postgres schema & RLS policies shipped in /db' },
  { key: 'ocr', name: 'OCR / document AI', status: 'unavailable', fallback: 'Simulated extractor with confidence scores and human review gate' },
  { key: 'email', name: 'Transactional email', status: 'unavailable', fallback: 'In-app notifications only' },
  { key: 'maps', name: 'Maps / geocoding', status: 'unavailable', fallback: 'Text-based location filters' },
  { key: 'jobs', name: 'Live job board feed', status: 'unavailable', fallback: 'Synthetic listings, explicitly labelled' },
  { key: 'housing', name: 'Live rental listings', status: 'unavailable', fallback: 'Synthetic listings, explicitly labelled' },
  { key: 'translation', name: 'Translation API', status: 'unavailable', fallback: 'Curated Bangla templates for core intents' },
  { key: 'payments', name: 'Payments', status: 'planned', fallback: 'Not implemented — no billing in this build' },
] as const;

/* ------------------------------- validation ------------------------------- */

function parse<T extends z.ZodTypeAny>(schema: T, value: unknown): z.infer<T> {
  const res = schema.safeParse(value);
  if (!res.success) {
    const first = res.error.issues[0];
    throw err.badRequest(`${first.path.join('.') || 'input'}: ${first.message}`);
  }
  return res.data;
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});
const demoLoginSchema = z.object({ persona: z.enum(['immigrant', 'professional', 'case_worker', 'recruiter', 'org_admin', 'platform_admin']) });
const onboardingSchema = z.object({
  preferredLanguage: z.enum(['en', 'bn']).optional(),
  currentCountry: z.string().max(2).optional(),
  destinationCountry: z.string().max(2).optional(),
  journeyStage: z.string().max(40).optional(),
  careerInterests: z.array(z.string().max(80)).max(10).optional(),
  educationInterest: z.string().max(120).optional(),
  learningGoals: z.string().max(500).optional(),
  supportNeeds: z.array(z.string().max(80)).max(10).optional(),
  fullName: z.string().trim().min(1).max(120).optional(),
});
const taskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().max(2000).optional().nullable(),
  caseId: z.string().max(60).optional().nullable(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  dueAt: z.string().max(40).optional().nullable(),
});
const caseSchema = z.object({
  title: z.string().trim().min(3).max(200),
  category: z.string().trim().min(2).max(60),
  jurisdiction: z.string().trim().min(2).max(10),
  reference: z.string().max(80).optional().nullable(),
  targetDate: z.string().max(40).optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
  status: z.string().max(40).optional(),
});
const documentSchema = z.object({
  title: z.string().trim().min(2).max(200),
  category: z.enum(['identity', 'passport', 'immigration', 'education', 'employment', 'financial', 'housing', 'language', 'other']),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain']),
  sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
  caseId: z.string().max(60).optional().nullable(),
  expiresAt: z.string().max(40).optional().nullable(),
  issuedAt: z.string().max(40).optional().nullable(),
  contentBase64: z.string().max(14_000_000).optional().nullable(),
});
const chatSchema = z.object({ message: z.string().trim().min(1).max(4000), conversationId: z.string().max(60).optional() });

/* --------------------------------- router -------------------------------- */

type Handler = (ctx: ApiContext, params: Record<string, string>, body: any, query: Record<string, string>) => any;

interface Route {
  method: string;
  regex: RegExp;
  keys: string[];
  handler: Handler;
}

const ROUTES: Route[] = [];

function route(method: string, pattern: string, handler: Handler) {
  const keys: string[] = [];
  const source = pattern
    .split('/')
    .map((seg) => {
      if (seg.startsWith(':')) {
        keys.push(seg.slice(1));
        return '([^/]+)';
      }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  ROUTES.push({ method, regex: new RegExp(`^${source}$`), keys, handler });
}

function rowOut<T extends Row | undefined>(row: T): any {
  if (!row) return row;
  const out: any = { ...row };
  for (const k of ['is_synthetic', 'is_demo', 'required', 'enabled', 'requires_approval', 'is_official', 'verified', 'current', 'remote', 'needs_review']) {
    if (k in out && typeof out[k] === 'number') out[k] = Boolean(out[k]);
  }
  return out;
}

/* --------------------------------- factory -------------------------------- */

export interface ApiOptions {
  schemaSql: string;
  demoMode?: boolean;
  runtime?: 'node' | 'browser';
}

export function createApi(driver: SqlDriver, crypto: CryptoPort, options: ApiOptions) {
  /* ------------------------------ bootstrap ------------------------------ */
  driver.exec(options.schemaSql);
  const seedResult = seedDatabase(driver, crypto);
  const demoMode = options.demoMode !== false;

  /* ------------------------------- helpers ------------------------------- */
  const publicUser = (u: SessionUser) => ({
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    role: u.role,
    orgId: u.org_id,
    orgName: u.org_name ?? null,
    language: u.language,
    isDemo: Boolean(u.is_demo),
  });

  function loadMe(ctx: ApiContext) {
    const user = requireUser(ctx);
    const prefs = ctx.driver.get<Row>(`SELECT * FROM user_preferences WHERE profile_id = ?`, [user.id]);
    const journey = ctx.driver.get<Row>(`SELECT * FROM journeys WHERE profile_id = ?`, [user.id]);
    const profile = ctx.driver.get<Row>(`SELECT * FROM profiles WHERE id = ?`, [user.id]);
    return {
      user: publicUser(user),
      profile: {
        ...rowOut(profile),
        password_hash: undefined,
        onboarding: parseJson(profile?.onboarding_json ?? null, null),
      },
      preferences: prefs ? { ...rowOut(prefs), ai_enabled: Boolean(prefs.ai_enabled), memory_enabled: Boolean(prefs.memory_enabled) } : null,
      journey: rowOut(journey) ?? null,
    };
  }

  function caseSummary(ctx: ApiContext, user: SessionUser) {
    const rows = ctx.driver.all<Row>(`SELECT * FROM immigration_cases WHERE owner_id = ? ORDER BY updated_at DESC`, [user.id]);
    return rows.filter((c) => canReadCase(ctx.driver, user, c)).map((c) => {
      const checklist = ctx.driver.all<Row>(`SELECT * FROM document_checklists WHERE case_id = ?`, [c.id]);
      const missing = checklist.filter((i) => i.required && i.status === 'missing').length;
      return {
        ...rowOut(c),
        checklistTotal: checklist.length,
        checklistMissing: missing,
        readiness: checklist.length ? Math.round(((checklist.length - missing) / checklist.length) * 100) : 0,
      };
    });
  }

  function requireCase(ctx: ApiContext, id: string, write = false): Row {
    const user = requireUser(ctx);
    const c = ctx.driver.get<Row>(`SELECT * FROM immigration_cases WHERE id = ?`, [id]);
    if (!c) throw err.notFound('Case not found.');
    const allowed = write ? canWriteCase(ctx.driver, user, c) : canReadCase(ctx.driver, user, c);
    if (!allowed) {
      audit(ctx, 'security.forbidden_access', 'case', id, { attempted: write ? 'write' : 'read' });
      throw err.forbidden('This case is not assigned or shared with you.');
    }
    return c;
  }

  /* --------------------------------- meta -------------------------------- */
  route('GET', '/health', (ctx) => ({
    ok: true,
    runtime: options.runtime ?? crypto.runtime,
    seeded: seedResult.seeded,
    time: nowIso(),
    aiMode: 'simulated-rule-based',
  }));

  route('GET', '/meta', (ctx) => ({
    stages: ctx.driver.all<Row>(`SELECT * FROM journey_stages ORDER BY order_index`).map((s) => ({
      key: s.key, name: s.name, nameBn: s.name_bn, description: s.description, order: s.order_index,
    })),
    integrations: INTEGRATIONS,
    demoAccounts: [
      { persona: 'immigrant', label: 'Nusrat Jahan — Immigrant (demo story)', email: 'nusrat@demo.digonto.app' },
      { persona: 'professional', label: 'Farhan Rahman — Authorized Professional', email: 'farhan@demo.digonto.app' },
      { persona: 'case_worker', label: 'Ayesha Karim — Nonprofit Case Worker', email: 'ayesha@demo.digonto.app' },
      { persona: 'recruiter', label: 'Daniel Okafor — Recruiter / Employer', email: 'daniel@demo.digonto.app' },
      { persona: 'org_admin', label: 'Priya Nair — Organization Admin', email: 'priya@demo.digonto.app' },
      { persona: 'platform_admin', label: 'Samira Chowdhury — Platform Admin', email: 'admin@demo.digonto.app' },
    ],
    demoPassword: demoMode ? 'Digonto2026!' : null,
    runtime: options.runtime ?? crypto.runtime,
    aiLabel: 'SIMULATED — rule-based engine grounded in your records; no hosted LLM connected.',
  }));

  /* --------------------------------- auth -------------------------------- */
  route('POST', '/auth/login', (ctx, _p, body) => {
    const { email, password } = parse(loginSchema, body);
    rateLimit(`login:${ctx.ip ?? 'local'}:${email}`, 10, 60_000);
    const row = ctx.driver.get<Row>(`SELECT * FROM profiles WHERE email = ?`, [email]);
    if (!row || !ctx.crypto.verifyPassword(password, row.password_hash)) {
      audit({ ...ctx, user: null }, 'auth.login_failed', 'profile', row?.id ?? null, { email });
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    if (row.status !== 'active') throw err.forbidden('This account is not active.');
    const { token, expiresAt } = createSession(ctx.driver, ctx.crypto, row.id, { ip: ctx.ip, userAgent: ctx.userAgent });
    ctx.driver.run(`UPDATE profiles SET last_login_at = ? WHERE id = ?`, [nowIso(), row.id]);
    const user = resolveSession(ctx.driver, ctx.crypto, token)!;
    audit({ ...ctx, user }, 'auth.login', 'session', null, { method: 'password' });
    return { token, expiresAt, user: publicUser(user) };
  });

  route('POST', '/auth/demo', (ctx, _p, body) => {
    if (!demoMode) throw err.forbidden('Demo sign-in is disabled.');
    const { persona } = parse(demoLoginSchema, body);
    rateLimit(`demo:${ctx.ip ?? 'local'}`, 60, 60_000);
    const row = ctx.driver.get<Row>(`SELECT * FROM profiles WHERE role = ? AND is_demo = 1 ORDER BY created_at LIMIT 1`, [persona]);
    if (!row) throw err.notFound('No demo account for that persona.');
    const { token, expiresAt } = createSession(ctx.driver, ctx.crypto, row.id, { ip: ctx.ip, userAgent: ctx.userAgent });
    const user = resolveSession(ctx.driver, ctx.crypto, token)!;
    audit({ ...ctx, user }, 'auth.login', 'session', null, { method: 'demo', persona });
    return { token, expiresAt, user: publicUser(user) };
  });

  route('POST', '/auth/logout', (ctx) => {
    if (ctx.token) revokeSession(ctx.driver, ctx.crypto, ctx.token);
    if (ctx.user) audit(ctx, 'auth.logout', 'session', null, {});
    return { ok: true };
  });

  route('GET', '/auth/session', (ctx) => (ctx.user ? loadMe(ctx) : { user: null }));

  /* ---------------------------------- me --------------------------------- */
  route('GET', '/me', (ctx) => loadMe(ctx));

  route('POST', '/me/onboarding', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const data = parse(onboardingSchema, body);
    const existing = parseJson<Record<string, unknown>>(
      ctx.driver.get<Row>(`SELECT onboarding_json FROM profiles WHERE id = ?`, [user.id])?.onboarding_json ?? null,
      {},
    );
    const merged = { ...existing, ...data };
    ctx.driver.run(`UPDATE profiles SET onboarding_json = ?, language = ? WHERE id = ?`, [
      JSON.stringify(merged),
      (data.preferredLanguage ?? user.language) as string,
      user.id,
    ]);
    if (data.fullName) ctx.driver.run(`UPDATE profiles SET full_name = ? WHERE id = ?`, [data.fullName, user.id]);
    ctx.driver.run(`UPDATE user_preferences SET language = ?, updated_at = ? WHERE profile_id = ?`, [
      data.preferredLanguage ?? user.language,
      nowIso(),
      user.id,
    ]);
    const journey = ctx.driver.get<Row>(`SELECT * FROM journeys WHERE profile_id = ?`, [user.id]);
    if (journey) {
      ctx.driver.run(`UPDATE journeys SET stage_key = COALESCE(?, stage_key), target_country = COALESCE(?, target_country), origin_country = COALESCE(?, origin_country), updated_at = ? WHERE id = ?`, [
        data.journeyStage ?? null,
        data.destinationCountry ?? null,
        data.currentCountry ?? null,
        nowIso(),
        journey.id,
      ]);
    } else {
      ctx.driver.run(
        `INSERT INTO journeys (id, profile_id, stage_key, origin_country, target_country, target_date, progress, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [uid('jrny'), user.id, data.journeyStage ?? 'preparation', data.currentCountry ?? null, data.destinationCountry ?? null, null, 5, nowIso(), nowIso()],
      );
    }
    audit(ctx, 'onboarding.updated', 'profile', user.id, { fields: Object.keys(data) });
    return loadMe(ctx);
  });

  route('PATCH', '/me/preferences', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const schema = z.object({
      language: z.enum(['en', 'bn']).optional(),
      aiEnabled: z.boolean().optional(),
      memoryEnabled: z.boolean().optional(),
      retentionDays: z.number().int().min(30).max(3650).optional(),
    });
    const d = parse(schema, body);
    ctx.driver.run(
      `UPDATE user_preferences SET language = COALESCE(?, language), ai_enabled = COALESCE(?, ai_enabled),
       memory_enabled = COALESCE(?, memory_enabled), retention_days = COALESCE(?, retention_days), updated_at = ? WHERE profile_id = ?`,
      [d.language ?? null, d.aiEnabled === undefined ? null : d.aiEnabled ? 1 : 0, d.memoryEnabled === undefined ? null : d.memoryEnabled ? 1 : 0, d.retentionDays ?? null, nowIso(), user.id],
    );
    if (d.language) ctx.driver.run(`UPDATE profiles SET language = ? WHERE id = ?`, [d.language, user.id]);
    audit(ctx, 'preferences.updated', 'user_preferences', user.id, d);
    return loadMe(ctx);
  });

  route('GET', '/me/export', (ctx) => {
    const user = requireUser(ctx);
    rateLimit(`export:${user.id}`, 5, 60_000);
    const tables: Array<[string, string]> = [
      ['profiles', 'id = ?'], ['user_preferences', 'profile_id = ?'], ['journeys', 'profile_id = ?'],
      ['user_goals', 'profile_id = ?'], ['tasks', 'profile_id = ?'], ['immigration_cases', 'owner_id = ?'],
      ['documents', 'owner_id = ?'], ['document_checklists', 'owner_id = ?'], ['career_profiles', 'profile_id = ?'],
      ['employment_history', 'profile_id = ?'], ['education_records', 'profile_id = ?'], ['skills', 'profile_id = ?'],
      ['job_applications', 'profile_id = ?'], ['credential_evaluations', 'profile_id = ?'],
      ['learning_progress', 'profile_id = ?'], ['housing_preferences', 'profile_id = ?'], ['saved_housing', 'profile_id = ?'],
      ['saved_resources', 'profile_id = ?'], ['ai_conversations', 'profile_id = ?'], ['memory_records', 'profile_id = ?'],
      ['notifications', 'profile_id = ?'], ['approval_requests', 'profile_id = ?'],
    ];
    const bundle: Record<string, unknown> = { exported_at: nowIso(), format: 'digonto.export.v1', profile_id: user.id };
    for (const [table, where] of tables) {
      const rows = ctx.driver.all<Row>(`SELECT * FROM ${table} WHERE ${where}`, [user.id]);
      bundle[table] = rows.map((r) => {
        const { password_hash, ...rest } = r;
        return rest;
      });
    }
    const convIds = (bundle.ai_conversations as Row[]).map((c) => c.id);
    bundle.ai_messages = convIds.length
      ? ctx.driver.all<Row>(`SELECT * FROM ai_messages WHERE conversation_id IN (${convIds.map(() => '?').join(',')})`, convIds)
      : [];
    audit(ctx, 'export.completed', 'profile', user.id, { tables: tables.length });
    return bundle;
  });

  route('DELETE', '/me', (ctx) => {
    const user = requireUser(ctx);
    audit(ctx, 'account.deletion_requested', 'profile', user.id, {});
    ctx.driver.run(`UPDATE profiles SET status = 'deleted' WHERE id = ?`, [user.id]);
    ctx.driver.run(`UPDATE sessions SET revoked_at = ? WHERE profile_id = ?`, [nowIso(), user.id]);
    return { ok: true, note: 'Account marked deleted and sessions revoked. In this demo the synthetic record set is retained for judge review; a production deployment would run the retention job.' };
  });

  /* -------------------------------- overview ------------------------------ */
  route('GET', '/overview', (ctx) => {
    const user = requireUser(ctx);
    const c = loadAuthorizedContext(ctx.driver, user);
    const cases = caseSummary(ctx, user);
    const milestones = c.journey
      ? ctx.driver.all<Row>(`SELECT * FROM milestones WHERE journey_id = ? ORDER BY order_index`, [c.journey.id])
      : [];
    const notifications = ctx.driver.all<Row>(`SELECT * FROM notifications WHERE profile_id = ? ORDER BY created_at DESC LIMIT 6`, [user.id]);
    const activities = ctx.driver.all<Row>(
      `SELECT * FROM audit_logs WHERE actor_id = ? ORDER BY created_at DESC LIMIT 8`,
      [user.id],
    );
    const missing = c.checklists.filter((i) => i.required && i.status === 'missing');
    const expiring = c.documents
      .filter((d) => d.expires_at)
      .map((d) => ({
        id: d.id,
        title: d.title,
        expires_at: d.expires_at,
        days: Math.ceil((new Date(d.expires_at).getTime() - Date.now()) / 86_400_000),
      }))
      .filter((d) => d.days <= 30)
      .sort((a, b) => a.days - b.days);
    const openTasks = c.tasks.filter((t) => t.status !== 'done');
    const jobs = c.jobs.slice(0, 3);
    return {
      journey: rowOut(c.journey ?? undefined) ?? null,
      milestones: milestones.map(rowOut),
      goals: c.goals.map(rowOut),
      cases,
      tasks: openTasks.map(rowOut),
      stats: {
        openTasks: openTasks.length,
        completedTasks: c.tasks.length - openTasks.length,
        documents: c.documents.length,
        documentsNeedingReview: c.documents.filter((d) => d.status === 'needs_review').length,
        missingDocuments: missing.length,
        activeCases: cases.filter((k) => !['COMPLETED'].includes(k.status)).length,
        applications: c.applications.length,
        lessonsDone: c.learning.filter((l) => l.status === 'done').length,
        lessonsTotal: c.learning.length,
      },
      attention: {
        missing: missing.slice(0, 4).map((m) => ({ id: m.id, item: m.item, caseId: m.case_id })),
        expiring: expiring.slice(0, 4).map((d) => ({ id: d.id, title: d.title, days: d.days, expiresAt: d.expires_at })),
      },
      notifications: notifications.map(rowOut),
      activity: activities.map(rowOut),
      opportunities: jobs.map((j) => ({ ...rowOut(j), matchSignal: 60 + (j.id.length % 30) })),
      pendingApprovals: Number(
        ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM approval_requests WHERE profile_id = ? AND status = 'pending'`, [user.id])?.c ?? 0,
      ),
    };
  });

  /* --------------------------------- journey ------------------------------ */
  route('GET', '/journey', (ctx) => {
    const user = requireUser(ctx);
    const journey = ctx.driver.get<Row>(`SELECT * FROM journeys WHERE profile_id = ?`, [user.id]);
    const milestones = journey
      ? ctx.driver.all<Row>(`SELECT * FROM milestones WHERE journey_id = ? ORDER BY order_index`, [journey.id])
      : [];
    return {
      journey: rowOut(journey) ?? null,
      milestones: milestones.map(rowOut),
      goals: ctx.driver.all<Row>(`SELECT * FROM user_goals WHERE profile_id = ? ORDER BY created_at DESC`, [user.id]).map(rowOut),
      stages: ctx.driver.all<Row>(`SELECT * FROM journey_stages ORDER BY order_index`).map((s) => ({
        key: s.key, name: s.name, nameBn: s.name_bn, description: s.description, order: s.order_index,
      })),
    };
  });

  route('PATCH', '/journey', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ stageKey: z.string().max(40).optional(), targetDate: z.string().max(40).nullable().optional(), progress: z.number().int().min(0).max(100).optional() }), body);
    const journey = ctx.driver.get<Row>(`SELECT * FROM journeys WHERE profile_id = ?`, [user.id]);
    if (!journey) throw err.notFound('Journey not found.');
    ctx.driver.run(
      `UPDATE journeys SET stage_key = COALESCE(?, stage_key), target_date = COALESCE(?, target_date), progress = COALESCE(?, progress), updated_at = ? WHERE id = ?`,
      [d.stageKey ?? null, d.targetDate === undefined ? null : d.targetDate, d.progress ?? null, nowIso(), journey.id],
    );
    audit(ctx, 'journey.updated', 'journey', journey.id, d);
    return { ok: true };
  });

  route('POST', '/goals', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ title: z.string().trim().min(3).max(200), category: z.string().max(40), targetDate: z.string().max(40).optional().nullable() }), body);
    const id = uid('goal');
    ctx.driver.run(
      `INSERT INTO user_goals (id, profile_id, title, category, status, target_date, progress, created_at) VALUES (?,?,?,?,?,?,?,?)`,
      [id, user.id, d.title, d.category, 'active', d.targetDate ?? null, 0, nowIso()],
    );
    audit(ctx, 'goal.created', 'user_goal', id, { category: d.category });
    return { id };
  });

  route('PATCH', '/goals/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ status: z.enum(['active', 'done', 'paused', 'archived']).optional(), progress: z.number().int().min(0).max(100).optional() }), body);
    const goal = ctx.driver.get<Row>(`SELECT * FROM user_goals WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!goal) throw err.notFound('Goal not found.');
    ctx.driver.run(`UPDATE user_goals SET status = COALESCE(?, status), progress = COALESCE(?, progress) WHERE id = ?`, [d.status ?? null, d.progress ?? null, p.id]);
    audit(ctx, 'goal.updated', 'user_goal', p.id, d);
    return { ok: true };
  });

  route('PATCH', '/milestones/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ status: z.enum(['pending', 'in_progress', 'done', 'blocked']) }), body);
    const ms = ctx.driver.get<Row>(
      `SELECT m.* FROM milestones m JOIN journeys j ON j.id = m.journey_id WHERE m.id = ? AND j.profile_id = ?`,
      [p.id, user.id],
    );
    if (!ms) throw err.notFound('Milestone not found.');
    ctx.driver.run(`UPDATE milestones SET status = ?, completed_at = ? WHERE id = ?`, [d.status, d.status === 'done' ? nowIso() : null, p.id]);
    audit(ctx, 'milestone.updated', 'milestone', p.id, d);
    return { ok: true };
  });

  /* ---------------------------------- tasks -------------------------------- */
  route('GET', '/tasks', (ctx, _p, _b, q) => {
    const user = requireUser(ctx);
    const rows = ctx.driver.all<Row>(
      `SELECT t.*, c.title AS case_title FROM tasks t LEFT JOIN immigration_cases c ON c.id = t.case_id
       WHERE t.profile_id = ? ORDER BY (t.status = 'done'), t.due_at IS NULL, t.due_at ASC`,
      [user.id],
    );
    const filtered = q.status ? rows.filter((r) => r.status === q.status) : rows;
    return filtered.map(rowOut);
  });

  route('POST', '/tasks', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(taskSchema, body);
    if (d.caseId) requireCase(ctx, d.caseId);
    const id = uid('task');
    ctx.driver.run(
      `INSERT INTO tasks (id, profile_id, case_id, title, description, status, priority, due_at, completed_at, source, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [id, user.id, d.caseId ?? null, d.title, d.description ?? null, 'todo', d.priority ?? 'medium', d.dueAt ?? null, null, 'user', nowIso()],
    );
    audit(ctx, 'task.created', 'task', id, { caseId: d.caseId ?? null });
    return { id };
  });

  route('PATCH', '/tasks/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ status: z.enum(['todo', 'in_progress', 'done', 'blocked']).optional(), title: z.string().trim().min(2).max(200).optional(), priority: z.enum(['low', 'medium', 'high', 'critical']).optional() }), body);
    const task = ctx.driver.get<Row>(`SELECT * FROM tasks WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!task) throw err.notFound('Task not found.');
    ctx.driver.run(
      `UPDATE tasks SET status = COALESCE(?, status), title = COALESCE(?, title), priority = COALESCE(?, priority), completed_at = ? WHERE id = ?`,
      [d.status ?? null, d.title ?? null, d.priority ?? null, d.status === 'done' ? nowIso() : d.status ? null : task.completed_at, p.id],
    );
    audit(ctx, 'task.updated', 'task', p.id, d);
    return { ok: true };
  });

  route('DELETE', '/tasks/:id', (ctx, p) => {
    const user = requireUser(ctx);
    const task = ctx.driver.get<Row>(`SELECT * FROM tasks WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!task) throw err.notFound('Task not found.');
    ctx.driver.run(`DELETE FROM tasks WHERE id = ?`, [p.id]);
    audit(ctx, 'task.deleted', 'task', p.id, {});
    return { ok: true };
  });

  /* ---------------------------------- cases -------------------------------- */
  route('GET', '/cases', (ctx) => {
    const user = requireUser(ctx);
    if (user.role === 'professional' || user.role === 'case_worker' || user.role === 'org_admin') {
      const rows = ctx.driver.all<Row>(
        `SELECT DISTINCT c.*, p.full_name AS client_name FROM immigration_cases c
         LEFT JOIN case_assignments ca ON ca.case_id = c.id
         LEFT JOIN profiles p ON p.id = c.owner_id
         WHERE c.assigned_professional_id = ? OR ca.profile_id = ? ${user.org_id ? 'OR c.org_id = ?' : ''}
         ORDER BY c.updated_at DESC`,
        user.org_id ? [user.id, user.id, user.org_id] : [user.id, user.id],
      );
      return rows.filter((c) => canReadCase(ctx.driver, user, c)).map(rowOut);
    }
    return caseSummary(ctx, user);
  });

  route('POST', '/cases', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(caseSchema, body);
    const id = uid('case');
    ctx.driver.run(
      `INSERT INTO immigration_cases (id, owner_id, org_id, title, category, jurisdiction, reference, status, stage, opened_at, target_date, assigned_professional_id, notes, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, user.id, null, d.title, d.category, d.jurisdiction.toUpperCase(), d.reference ?? null, d.status ?? 'NOT_STARTED', null, nowIso(), d.targetDate ?? null, null, d.notes ?? null, nowIso(), nowIso()],
    );
    ctx.driver.run(`INSERT INTO case_activities (id, case_id, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)`, [
      uid('act'), id, user.id, 'case.created', `Case created: ${d.title}`, nowIso(),
    ]);
    audit(ctx, 'case.created', 'case', id, { category: d.category, jurisdiction: d.jurisdiction });

    // Demo workflow: case created -> checklist comparison -> missing-document tasks -> notify
    let workflow: any = null;
    try {
      workflow = runWorkflow(ctx.driver, ctx, user, 'wf_case_created', `Case created: ${d.title}`);
    } catch {
      workflow = null;
    }
    return { id, workflow };
  });

  route('GET', '/cases/:id', (ctx, p) => {
    const c = requireCase(ctx, p.id);
    const checklist = ctx.driver.all<Row>(`SELECT * FROM document_checklists WHERE case_id = ? ORDER BY required DESC, item`, [c.id]);
    const notes = ctx.driver.all<Row>(
      `SELECT n.*, pr.full_name AS author_name, pr.role AS author_role FROM case_notes n JOIN profiles pr ON pr.id = n.author_id WHERE n.case_id = ? ORDER BY n.created_at DESC`,
      [c.id],
    );
    const timeline = ctx.driver.all<Row>(
      `SELECT a.*, pr.full_name AS actor_name FROM case_activities a LEFT JOIN profiles pr ON pr.id = a.actor_id WHERE a.case_id = ? ORDER BY a.created_at DESC`,
      [c.id],
    );
    const documents = ctx.driver.all<Row>(
      `SELECT * FROM documents WHERE case_id = ? AND deleted_at IS NULL ORDER BY uploaded_at DESC`,
      [c.id],
    );
    const tasks = ctx.driver.all<Row>(`SELECT * FROM tasks WHERE case_id = ? ORDER BY (status='done'), due_at`, [c.id]);
    const professional = c.assigned_professional_id
      ? ctx.driver.get<Row>(`SELECT id, full_name, email, role FROM profiles WHERE id = ?`, [c.assigned_professional_id])
      : null;
    const missing = checklist.filter((i) => i.required && i.status === 'missing').length;
    return {
      case: {
        ...rowOut(c),
        readiness: checklist.length ? Math.round(((checklist.length - missing) / checklist.length) * 100) : 0,
      },
      checklist: checklist.map(rowOut),
      notes: notes.map(rowOut),
      timeline: timeline.map(rowOut),
      documents: documents.map(rowOut),
      tasks: tasks.map(rowOut),
      professional: rowOut(professional ?? undefined) ?? null,
      permissions: {
        canWrite: canWriteCase(ctx.driver, requireUser(ctx), c),
        canSeeInternalNotes: requireUser(ctx).role !== 'immigrant' && requireUser(ctx).role !== 'demo',
      },
    };
  });

  route('PATCH', '/cases/:id', (ctx, p, body) => {
    const c = requireCase(ctx, p.id, true);
    const d = parse(z.object({
      status: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'WAITING_FOR_DOCUMENTS', 'READY_FOR_REVIEW', 'SUBMITTED', 'UNDER_REVIEW', 'ACTION_REQUIRED', 'COMPLETED', 'ON_HOLD']).optional(),
      notes: z.string().max(4000).optional().nullable(),
      targetDate: z.string().max(40).optional().nullable(),
      stage: z.string().max(40).optional().nullable(),
    }), body);
    if (d.status && d.status !== c.status) {
      ctx.driver.run(`INSERT INTO case_activities (id, case_id, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)`, [
        uid('act'), c.id, requireUser(ctx).id, 'case.status_changed', `Status: ${c.status} → ${d.status}`, nowIso(),
      ]);
    }
    ctx.driver.run(
      `UPDATE immigration_cases SET status = COALESCE(?, status), notes = COALESCE(?, notes), target_date = COALESCE(?, target_date), stage = COALESCE(?, stage), updated_at = ? WHERE id = ?`,
      [d.status ?? null, d.notes === undefined ? null : d.notes, d.targetDate === undefined ? null : d.targetDate, d.stage === undefined ? null : d.stage, nowIso(), c.id],
    );
    audit(ctx, 'case.updated', 'case', c.id, { status: d.status ?? null });
    return { ok: true };
  });

  route('POST', '/cases/:id/notes', (ctx, p, body) => {
    const c = requireCase(ctx, p.id, true);
    const d = parse(z.object({ body: z.string().trim().min(1).max(4000), visibility: z.enum(['shared', 'internal']).optional() }), body);
    const user = requireUser(ctx);
    const isStaff = user.role !== 'immigrant' && user.role !== 'demo';
    const visibility = d.visibility === 'internal' && isStaff ? 'internal' : 'shared';
    const id = uid('note');
    ctx.driver.run(`INSERT INTO case_notes (id, case_id, author_id, body, visibility, created_at) VALUES (?,?,?,?,?,?)`, [
      id, c.id, user.id, d.body, visibility, nowIso(),
    ]);
    ctx.driver.run(`INSERT INTO case_activities (id, case_id, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)`, [
      uid('act'), c.id, user.id, 'case.note_added', `Note added (${visibility})`, nowIso(),
    ]);
    audit(ctx, 'case.note_added', 'case', c.id, { visibility });
    return { id };
  });

  route('PATCH', '/cases/:id/checklist/:itemId', (ctx, p, body) => {
    const c = requireCase(ctx, p.id, true);
    const d = parse(z.object({ status: z.enum(['missing', 'uploaded', 'verified', 'not_applicable']), documentId: z.string().max(60).optional().nullable() }), body);
    const item = ctx.driver.get<Row>(`SELECT * FROM document_checklists WHERE id = ? AND case_id = ?`, [p.itemId, c.id]);
    if (!item) throw err.notFound('Checklist item not found.');
    if (d.documentId) {
      const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND owner_id = ?`, [d.documentId, c.owner_id]);
      if (!doc) throw err.badRequest('Linked document not found for this case owner.');
    }
    ctx.driver.run(`UPDATE document_checklists SET status = ?, document_id = COALESCE(?, document_id) WHERE id = ?`, [
      d.status, d.documentId ?? null, p.itemId,
    ]);
    ctx.driver.run(`INSERT INTO case_activities (id, case_id, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)`, [
      uid('act'), c.id, requireUser(ctx).id, 'checklist.updated', `${item.item}: ${item.status} → ${d.status}`, nowIso(),
    ]);
    audit(ctx, 'checklist.updated', 'document_checklist', p.itemId, { status: d.status });
    return { ok: true };
  });

  /* -------------------------------- documents ------------------------------ */
  route('GET', '/documents', (ctx, _p, _b, q) => {
    const user = requireUser(ctx);
    const rows = ctx.driver.all<Row>(
      `SELECT d.*, c.title AS case_title FROM documents d LEFT JOIN immigration_cases c ON c.id = d.case_id
       WHERE d.owner_id = ? AND d.deleted_at IS NULL ORDER BY d.uploaded_at DESC`,
      [user.id],
    );
    let out = rows;
    if (q.category) out = out.filter((r) => r.category === q.category);
    if (q.q) {
      const needle = q.q.toLowerCase();
      out = out.filter((r) => `${r.title} ${r.file_name} ${r.category}`.toLowerCase().includes(needle));
    }
    return out.map(rowOut);
  });

  route('POST', '/documents', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(documentSchema, body);
    if (d.caseId) requireCase(ctx, d.caseId);
    const safeName = d.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    if (!/\.(pdf|png|jpe?g|webp|txt)$/i.test(safeName)) throw err.badRequest('Unsupported file extension.');
    const id = uid('doc');
    ctx.driver.run(
      `INSERT INTO documents (id, owner_id, case_id, title, category, file_name, mime_type, size_bytes, storage_key, checksum, status, issued_at, expires_at, is_synthetic, uploaded_at, updated_at, deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, user.id, d.caseId ?? null, d.title, d.category, safeName, d.mimeType, d.sizeBytes, `private/${user.id}/${id}/${safeName}`,
        ctx.crypto.sha256Hex(`${id}:${d.sizeBytes}`).slice(0, 32), 'active', d.issuedAt ?? null, d.expiresAt ?? null, 0, nowIso(), nowIso(), null],
    );
    if (d.contentBase64) {
      ctx.driver.run(`INSERT INTO document_blobs (document_id, mime, bytes_b64, size_bytes, created_at) VALUES (?,?,?,?,?)`, [
        id, d.mimeType, d.contentBase64, d.sizeBytes, nowIso(),
      ]);
    }
    if (d.caseId) {
      ctx.driver.run(
        `UPDATE document_checklists SET status = 'uploaded', document_id = ? WHERE case_id = ? AND lower(item) LIKE ? AND status = 'missing'`,
        [id, d.caseId, `%${d.category}%`],
      );
      ctx.driver.run(`INSERT INTO case_activities (id, case_id, actor_id, action, detail, created_at) VALUES (?,?,?,?,?,?)`, [
        uid('act'), d.caseId, user.id, 'document.uploaded', `Uploaded ${d.title}`, nowIso(),
      ]);
    }
    audit(ctx, 'document.upload', 'document', id, { category: d.category, size: d.sizeBytes, hasBlob: Boolean(d.contentBase64) });
    return { id, note: 'Uploaded to private storage scope. OCR extraction is simulated in this build.' };
  });

  route('GET', '/documents/:id', (ctx, p) => {
    const user = requireUser(ctx);
    const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL`, [p.id]);
    if (!doc) throw err.notFound('Document not found.');
    if (!canReadDocument(ctx.driver, user, doc)) {
      audit(ctx, 'security.forbidden_access', 'document', p.id, { attempted: 'read' });
      throw err.forbidden('You do not have access to this document.');
    }
    const extractions = ctx.driver.all<Row>(`SELECT * FROM document_extractions WHERE document_id = ? ORDER BY confidence ASC`, [doc.id]);
    const checklist = doc.case_id
      ? ctx.driver.all<Row>(`SELECT * FROM document_checklists WHERE case_id = ? AND (document_id = ? OR status = 'missing')`, [doc.case_id, doc.id])
      : [];
    const hasBlob = ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM document_blobs WHERE document_id = ?`, [doc.id]);
    audit(ctx, 'document.access', 'document', doc.id, { owner: doc.owner_id === user.id ? 'self' : 'shared' });
    return {
      document: rowOut(doc),
      extractions: extractions.map(rowOut),
      checklist: checklist.map(rowOut),
      hasFile: Number(hasBlob?.c ?? 0) > 0,
    };
  });

  route('GET', '/documents/:id/file', (ctx, p) => {
    const user = requireUser(ctx);
    const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL`, [p.id]);
    if (!doc) throw err.notFound('Document not found.');
    if (!canReadDocument(ctx.driver, user, doc)) throw err.forbidden();
    const blob = ctx.driver.get<Row>(`SELECT * FROM document_blobs WHERE document_id = ?`, [doc.id]);
    audit(ctx, 'document.access', 'document', doc.id, { scope: 'file' });
    if (!blob) return { hasFile: false, note: 'Synthetic seed record — no binary file stored. Preview is generated and clearly labelled.' };
    return { hasFile: true, mime: blob.mime, dataUrl: `data:${blob.mime};base64,${blob.bytes_b64}` };
  });

  route('POST', '/documents/:id/extract', (ctx, p) => {
    const user = requireUser(ctx);
    const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND owner_id = ?`, [p.id, user.id]);
    if (!doc) throw err.notFound('Document not found.');
    const existing = ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM document_extractions WHERE document_id = ?`, [doc.id]);
    if (Number(existing?.c ?? 0) === 0) {
      const fields: Array<[string, string, number]> = [
        ['Document type', doc.category, 0.9],
        ['Title', doc.title, 0.95],
        ['Detected date', new Date(doc.uploaded_at).toISOString().slice(0, 10), 0.66],
      ];
      for (const [name, value, conf] of fields) {
        ctx.driver.run(
          `INSERT INTO document_extractions (id, document_id, field_name, field_value, confidence, needs_review, reviewed_by, reviewed_at, engine, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [uid('ext'), doc.id, name, value, conf, conf < 0.8 ? 1 : 0, null, null, 'simulated-extractor', nowIso()],
        );
      }
    }
    audit(ctx, 'document.extraction_run', 'document', doc.id, { engine: 'simulated-extractor' });
    return {
      ok: true,
      engine: 'simulated-extractor',
      note: 'SIMULATED: no OCR model is connected. Values are derived from document metadata and must be reviewed.',
    };
  });

  route('PATCH', '/documents/:id/extractions/:extId', (ctx, p, body) => {
    const user = requireUser(ctx);
    const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND owner_id = ?`, [p.id, user.id]);
    if (!doc) throw err.notFound('Document not found.');
    const d = parse(z.object({ value: z.string().max(500).optional(), confirmed: z.boolean() }), body);
    ctx.driver.run(
      `UPDATE document_extractions SET field_value = COALESCE(?, field_value), needs_review = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ? AND document_id = ?`,
      [d.value ?? null, d.confirmed ? 0 : 1, d.confirmed ? user.id : null, d.confirmed ? nowIso() : null, p.extId, doc.id],
    );
    ctx.driver.run(`UPDATE documents SET status = CASE WHEN (SELECT COUNT(*) FROM document_extractions WHERE document_id = ? AND needs_review = 1) = 0 THEN 'active' ELSE 'needs_review' END WHERE id = ?`, [doc.id, doc.id]);
    audit(ctx, 'document.extraction_reviewed', 'document', doc.id, { confirmed: d.confirmed });
    return { ok: true };
  });

  route('PATCH', '/documents/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND owner_id = ?`, [p.id, user.id]);
    if (!doc) throw err.notFound('Document not found.');
    const d = parse(z.object({
      title: z.string().trim().min(2).max(200).optional(),
      category: z.enum(['identity', 'passport', 'immigration', 'education', 'employment', 'financial', 'housing', 'language', 'other']).optional(),
      expiresAt: z.string().max(40).nullable().optional(),
      status: z.enum(['active', 'needs_review', 'expired', 'archived']).optional(),
      caseId: z.string().max(60).nullable().optional(),
    }), body);
    if (d.caseId) requireCase(ctx, d.caseId);
    ctx.driver.run(
      `UPDATE documents SET title = COALESCE(?, title), category = COALESCE(?, category), expires_at = COALESCE(?, expires_at),
       status = COALESCE(?, status), case_id = COALESCE(?, case_id), updated_at = ? WHERE id = ?`,
      [d.title ?? null, d.category ?? null, d.expiresAt === undefined ? null : d.expiresAt, d.status ?? null, d.caseId === undefined ? null : d.caseId, nowIso(), doc.id],
    );
    audit(ctx, 'document.updated', 'document', doc.id, d);
    return { ok: true };
  });

  route('DELETE', '/documents/:id', (ctx, p) => {
    const user = requireUser(ctx);
    const doc = ctx.driver.get<Row>(`SELECT * FROM documents WHERE id = ? AND owner_id = ?`, [p.id, user.id]);
    if (!doc) throw err.notFound('Document not found.');
    ctx.driver.run(`UPDATE documents SET status = 'deleted', deleted_at = ? WHERE id = ?`, [nowIso(), doc.id]);
    ctx.driver.run(`DELETE FROM document_blobs WHERE document_id = ?`, [doc.id]);
    audit(ctx, 'document.deleted', 'document', doc.id, { category: doc.category });
    return { ok: true };
  });

  /* --------------------------------- career -------------------------------- */
  route('GET', '/career', (ctx) => {
    const user = requireUser(ctx);
    const profile = ctx.driver.get<Row>(`SELECT * FROM career_profiles WHERE profile_id = ?`, [user.id]);
    return {
      profile: rowOut(profile) ?? null,
      employment: ctx.driver.all<Row>(`SELECT * FROM employment_history WHERE profile_id = ? ORDER BY current DESC, start_date DESC`, [user.id]).map(rowOut),
      education: ctx.driver.all<Row>(`SELECT * FROM education_records WHERE profile_id = ? ORDER BY graduation_year DESC`, [user.id]).map(rowOut),
      skills: ctx.driver.all<Row>(`SELECT * FROM skills WHERE profile_id = ? ORDER BY level DESC, name`, [user.id]).map(rowOut),
      applications: ctx.driver.all<Row>(
        `SELECT a.*, j.title AS job_title, j.employer, j.location, j.is_synthetic FROM job_applications a JOIN job_listings j ON j.id = a.job_id WHERE a.profile_id = ? ORDER BY a.updated_at DESC`,
        [user.id],
      ).map(rowOut),
    };
  });

  route('PATCH', '/career', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({
      headline: z.string().max(160).optional(), summary: z.string().max(2000).optional(),
      targetRole: z.string().max(120).optional(), targetCountry: z.string().max(2).optional(),
      yearsExperience: z.number().int().min(0).max(60).optional(), availability: z.string().max(120).optional(),
    }), body);
    const existing = ctx.driver.get<Row>(`SELECT * FROM career_profiles WHERE profile_id = ?`, [user.id]);
    if (existing) {
      ctx.driver.run(
        `UPDATE career_profiles SET headline = COALESCE(?, headline), summary = COALESCE(?, summary), target_role = COALESCE(?, target_role),
         target_country = COALESCE(?, target_country), years_experience = COALESCE(?, years_experience), availability = COALESCE(?, availability), updated_at = ? WHERE profile_id = ?`,
        [d.headline ?? null, d.summary ?? null, d.targetRole ?? null, d.targetCountry ?? null, d.yearsExperience ?? null, d.availability ?? null, nowIso(), user.id],
      );
    } else {
      ctx.driver.run(
        `INSERT INTO career_profiles (id, profile_id, headline, summary, target_role, target_country, years_experience, availability, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [uid('cp'), user.id, d.headline ?? null, d.summary ?? null, d.targetRole ?? null, d.targetCountry ?? null, d.yearsExperience ?? null, d.availability ?? null, nowIso()],
      );
    }
    audit(ctx, 'career.updated', 'career_profile', user.id, { fields: Object.keys(d) });
    return { ok: true };
  });

  route('POST', '/skills', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ name: z.string().trim().min(1).max(80), level: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).optional() }), body);
    const id = uid('skl');
    ctx.driver.run(`INSERT INTO skills (id, profile_id, name, level, source, verified) VALUES (?,?,?,?,?,?)`, [id, user.id, d.name, d.level ?? 'intermediate', 'self', 0]);
    audit(ctx, 'skill.created', 'skill', id, { name: d.name });
    return { id };
  });

  route('GET', '/jobs', (ctx, _p, _b, q) => {
    requireUser(ctx);
    const rows = ctx.driver.all<Row>(`SELECT * FROM job_listings WHERE status = 'open' ORDER BY posted_at DESC`);
    let out = rows;
    if (q.q) {
      const n = q.q.toLowerCase();
      out = out.filter((r) => `${r.title} ${r.employer} ${r.location} ${r.description}`.toLowerCase().includes(n));
    }
    if (q.remote === 'true') out = out.filter((r) => Boolean(r.remote));
    return out.map(rowOut);
  });

  route('POST', '/jobs/:id/save', (ctx, p) => {
    const user = requireUser(ctx);
    const job = ctx.driver.get<Row>(`SELECT * FROM job_listings WHERE id = ? AND status = 'open'`, [p.id]);
    if (!job) throw err.notFound('Job listing not found.');
    const existing = ctx.driver.get<Row>(`SELECT * FROM job_applications WHERE profile_id = ? AND job_id = ?`, [user.id, job.id]);
    if (existing) return { id: existing.id, alreadySaved: true };
    const id = uid('app');
    ctx.driver.run(
      `INSERT INTO job_applications (id, profile_id, job_id, status, cv_version, cover_letter, match_score, notes, shared_with_org_id, consent_at, applied_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, user.id, job.id, 'SAVED', 'cv-v3-2026', null, 60, 'Saved from Career.', null, null, null, nowIso()],
    );
    audit(ctx, 'job.saved', 'job_listing', job.id, { synthetic: Boolean(job.is_synthetic) });
    let workflow: any = null;
    try {
      workflow = runWorkflow(ctx.driver, ctx, user, 'wf_job_saved', `Job saved: ${job.title}`);
    } catch { workflow = null; }
    return { id, workflow };
  });

  route('PATCH', '/applications/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({
      status: z.enum(['SAVED', 'APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER_RECEIVED', 'REJECTED', 'WITHDRAWN']).optional(),
      notes: z.string().max(2000).optional(),
    }), body);
    const app = ctx.driver.get<Row>(`SELECT * FROM job_applications WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!app) throw err.notFound('Application not found.');
    ctx.driver.run(`UPDATE job_applications SET status = COALESCE(?, status), notes = COALESCE(?, notes), applied_at = COALESCE(?, applied_at), updated_at = ? WHERE id = ?`, [
      d.status ?? null, d.notes ?? null, d.status && d.status !== 'SAVED' ? nowIso() : null, nowIso(), app.id,
    ]);
    audit(ctx, 'application.updated', 'job_application', app.id, { status: d.status ?? null });
    return { ok: true };
  });

  /* ------------------------------- credentials ----------------------------- */
  route('GET', '/credentials', (ctx) => {
    const user = requireUser(ctx);
    return {
      education: ctx.driver.all<Row>(`SELECT * FROM education_records WHERE profile_id = ?`, [user.id]).map(rowOut),
      evaluations: ctx.driver.all<Row>(`SELECT * FROM credential_evaluations WHERE profile_id = ? ORDER BY updated_at DESC`, [user.id]).map((r) => ({
        ...rowOut(r),
        checklist: parseJson<Array<{ label: string; done: boolean }>>(r.checklist_json, []),
      })),
      bodies: ctx.driver.all<Row>(`SELECT * FROM knowledge_sources WHERE type IN ('institution','government') AND slug IN ('wes','cicic','ecctis')`).map(rowOut),
    };
  });

  route('POST', '/credentials/:id/advance', (ctx, p) => {
    const user = requireUser(ctx);
    const cred = ctx.driver.get<Row>(`SELECT * FROM credential_evaluations WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!cred) throw err.notFound('Credential evaluation not found.');
    const checklist = parseJson<Array<{ label: string; done: boolean }>>(cred.checklist_json, []);
    const next = checklist.findIndex((c) => !c.done);
    if (next >= 0) checklist[next].done = true;
    const progress = checklist.length ? Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100) : 0;
    const status = progress === 100 ? 'COMPLETED' : progress > 0 ? 'IN_PROGRESS' : cred.status;
    ctx.driver.run(`UPDATE credential_evaluations SET checklist_json = ?, progress = ?, status = ?, updated_at = ? WHERE id = ?`, [
      JSON.stringify(checklist), progress, status, nowIso(), cred.id,
    ]);
    audit(ctx, 'credential.checklist_advanced', 'credential_evaluation', cred.id, { progress });
    return { progress, checklist, status };
  });

  /* --------------------------------- language ------------------------------ */
  route('GET', '/language', (ctx) => {
    const user = requireUser(ctx);
    return {
      courses: ctx.driver.all<Row>(`SELECT * FROM language_courses`).map(rowOut),
      progress: ctx.driver.all<Row>(
        `SELECT lp.*, lc.title AS course_title, lc.level FROM learning_progress lp JOIN language_courses lc ON lc.id = lp.course_id WHERE lp.profile_id = ? ORDER BY lp.plan_day ASC`,
        [user.id],
      ).map(rowOut),
      goal: ctx.driver.get<Row>(`SELECT * FROM user_goals WHERE profile_id = ? AND category = 'language'`, [user.id]) ?? null,
    };
  });

  route('PATCH', '/learning/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ status: z.enum(['todo', 'in_progress', 'done']), score: z.number().int().min(0).max(100).optional() }), body);
    const row = ctx.driver.get<Row>(`SELECT * FROM learning_progress WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!row) throw err.notFound('Lesson not found.');
    ctx.driver.run(`UPDATE learning_progress SET status = ?, score = COALESCE(?, score), completed_at = ?, updated_at = ? WHERE id = ?`, [
      d.status, d.score ?? null, d.status === 'done' ? nowIso() : null, nowIso(), row.id,
    ]);
    audit(ctx, 'learning.updated', 'learning_progress', row.id, { status: d.status });
    return { ok: true };
  });

  /* ---------------------------------- housing ------------------------------ */
  route('GET', '/housing', (ctx) => {
    const user = requireUser(ctx);
    const prefs = ctx.driver.get<Row>(`SELECT * FROM housing_preferences WHERE profile_id = ?`, [user.id]);
    const listings = ctx.driver.all<Row>(`SELECT * FROM housing_listings WHERE status = 'open' ORDER BY rent ASC`);
    const saved = ctx.driver.all<Row>(
      `SELECT sh.*, hl.title, hl.city, hl.rent, hl.currency, hl.bedrooms, hl.accessibility, hl.is_synthetic, hl.available_from, hl.accommodation_type
       FROM saved_housing sh JOIN housing_listings hl ON hl.id = sh.listing_id WHERE sh.profile_id = ?`,
      [user.id],
    );
    return {
      preferences: rowOut(prefs) ?? null,
      listings: listings.map((l) => ({
        ...rowOut(l),
        withinBudget: prefs?.budget_max ? l.rent <= prefs.budget_max : null,
      })),
      saved: saved.map(rowOut),
      disclaimer: 'All listings are synthetic demo records. Availability, prices and landlords are not real.',
    };
  });

  route('PUT', '/housing/preferences', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({
      city: z.string().max(80).optional().nullable(), country: z.string().max(2).optional().nullable(),
      budgetMax: z.number().int().min(0).max(100000).optional().nullable(), householdSize: z.number().int().min(1).max(20).optional().nullable(),
      accommodationType: z.string().max(40).optional().nullable(), accessibilityNeeds: z.string().max(200).optional().nullable(),
      moveInBy: z.string().max(40).optional().nullable(), notes: z.string().max(1000).optional().nullable(),
    }), body);
    const existing = ctx.driver.get<Row>(`SELECT * FROM housing_preferences WHERE profile_id = ?`, [user.id]);
    if (existing) {
      ctx.driver.run(
        `UPDATE housing_preferences SET city = COALESCE(?, city), country = COALESCE(?, country), budget_max = COALESCE(?, budget_max),
         household_size = COALESCE(?, household_size), accommodation_type = COALESCE(?, accommodation_type),
         accessibility_needs = COALESCE(?, accessibility_needs), move_in_by = COALESCE(?, move_in_by), notes = COALESCE(?, notes), updated_at = ? WHERE profile_id = ?`,
        [d.city ?? null, d.country ?? null, d.budgetMax ?? null, d.householdSize ?? null, d.accommodationType ?? null, d.accessibilityNeeds ?? null, d.moveInBy ?? null, d.notes ?? null, nowIso(), user.id],
      );
    } else {
      ctx.driver.run(
        `INSERT INTO housing_preferences (id, profile_id, city, country, budget_max, currency, household_size, accommodation_type, accessibility_needs, move_in_by, notes, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [uid('hp'), user.id, d.city ?? null, d.country ?? null, d.budgetMax ?? null, 'CAD', d.householdSize ?? null, d.accommodationType ?? null, d.accessibilityNeeds ?? null, d.moveInBy ?? null, d.notes ?? null, nowIso()],
      );
    }
    audit(ctx, 'housing.preferences_updated', 'housing_preferences', user.id, d);
    let workflow: any = null;
    try { workflow = runWorkflow(ctx.driver, ctx, user, 'wf_housing', 'Housing preferences updated'); } catch { workflow = null; }
    return { ok: true, workflow };
  });

  route('POST', '/housing/save/:listingId', (ctx, p) => {
    const user = requireUser(ctx);
    const listing = ctx.driver.get<Row>(`SELECT * FROM housing_listings WHERE id = ?`, [p.listingId]);
    if (!listing) throw err.notFound('Listing not found.');
    const existing = ctx.driver.get<Row>(`SELECT * FROM saved_housing WHERE profile_id = ? AND listing_id = ?`, [user.id, listing.id]);
    if (existing) return { id: existing.id, alreadySaved: true };
    const id = uid('sh');
    ctx.driver.run(`INSERT INTO saved_housing (id, profile_id, listing_id, stage, notes, viewing_at, created_at) VALUES (?,?,?,?,?,?,?)`, [
      id, user.id, listing.id, 'saved', null, null, nowIso(),
    ]);
    audit(ctx, 'housing.saved', 'housing_listing', listing.id, { synthetic: true });
    return { id };
  });

  route('PATCH', '/housing/saved/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ stage: z.enum(['saved', 'inquired', 'viewing_scheduled', 'applied', 'declined']).optional(), notes: z.string().max(1000).optional(), viewingAt: z.string().max(40).nullable().optional() }), body);
    const row = ctx.driver.get<Row>(`SELECT * FROM saved_housing WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!row) throw err.notFound('Saved listing not found.');
    ctx.driver.run(`UPDATE saved_housing SET stage = COALESCE(?, stage), notes = COALESCE(?, notes), viewing_at = COALESCE(?, viewing_at) WHERE id = ?`, [
      d.stage ?? null, d.notes ?? null, d.viewingAt === undefined ? null : d.viewingAt, row.id,
    ]);
    audit(ctx, 'housing.saved_updated', 'saved_housing', row.id, d);
    return { ok: true };
  });

  /* --------------------------------- benefits ------------------------------ */
  route('GET', '/benefits', (ctx, _p, _b, q) => {
    const user = requireUser(ctx);
    const rows = ctx.driver.all<Row>(
      `SELECT b.*, s.name AS source_name, s.url AS source_url FROM benefit_programs b LEFT JOIN knowledge_sources s ON s.id = b.source_id ORDER BY b.jurisdiction, b.name`,
    );
    let out = rows;
    if (q.jurisdiction) out = out.filter((r) => r.jurisdiction === q.jurisdiction);
    if (q.q) {
      const n = q.q.toLowerCase();
      out = out.filter((r) => `${r.name} ${r.summary} ${r.criteria} ${r.category}`.toLowerCase().includes(n));
    }
    const saved = ctx.driver.all<Row>(`SELECT * FROM saved_resources WHERE profile_id = ? AND resource_type = 'benefit'`, [user.id]);
    const savedIds = new Set(saved.map((s) => s.resource_id));
    return out.map((r) => ({ ...rowOut(r), saved: savedIds.has(r.id) }));
  });

  route('POST', '/benefits/:id/save', (ctx, p) => {
    const user = requireUser(ctx);
    const benefit = ctx.driver.get<Row>(`SELECT * FROM benefit_programs WHERE id = ?`, [p.id]);
    if (!benefit) throw err.notFound('Program not found.');
    const existing = ctx.driver.get<Row>(`SELECT * FROM saved_resources WHERE profile_id = ? AND resource_type = 'benefit' AND resource_id = ?`, [user.id, benefit.id]);
    if (existing) {
      ctx.driver.run(`DELETE FROM saved_resources WHERE id = ?`, [existing.id]);
      audit(ctx, 'benefit.unsaved', 'benefit_program', benefit.id, {});
      return { saved: false };
    }
    ctx.driver.run(`INSERT INTO saved_resources (id, profile_id, resource_type, resource_id, note, created_at) VALUES (?,?,?,?,?,?)`, [
      uid('sr'), user.id, 'benefit', benefit.id, null, nowIso(),
    ]);
    audit(ctx, 'benefit.saved', 'benefit_program', benefit.id, {});
    return { saved: true };
  });

  /* --------------------------------- community ----------------------------- */
  route('GET', '/community', (ctx) => {
    const user = requireUser(ctx);
    return {
      services: ctx.driver.all<Row>(
        `SELECT s.*, o.name AS org_name FROM nonprofit_services s LEFT JOIN organizations o ON o.id = s.org_id ORDER BY s.name`,
      ).map(rowOut),
      events: ctx.driver.all<Row>(
        `SELECT e.*, o.name AS org_name FROM community_events e LEFT JOIN organizations o ON o.id = e.org_id WHERE e.moderation_status = 'approved' ORDER BY e.starts_at`,
      ).map(rowOut),
      referrals: ctx.driver.all<Row>(
        `SELECT r.*, s.name AS service_name FROM referrals r LEFT JOIN nonprofit_services s ON s.id = r.service_id WHERE r.profile_id = ? ORDER BY r.created_at DESC`,
        [user.id],
      ).map(rowOut),
      organizations: ctx.driver.all<Row>(`SELECT id, name, type, country FROM organizations WHERE type != 'platform'`).map(rowOut),
    };
  });

  route('POST', '/referrals', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ serviceId: z.string().max(60), note: z.string().max(1000).optional() }), body);
    const service = ctx.driver.get<Row>(`SELECT * FROM nonprofit_services WHERE id = ?`, [d.serviceId]);
    if (!service) throw err.notFound('Service not found.');
    const id = uid('ref');
    ctx.driver.run(
      `INSERT INTO referrals (id, org_id, profile_id, service_id, status, note, created_by, approved_by, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [id, service.org_id, user.id, service.id, 'awaiting_approval', d.note ?? null, user.id, null, nowIso(), nowIso()],
    );
    const approvalId = uid('apr');
    ctx.driver.run(
      `INSERT INTO approval_requests (id, profile_id, org_id, action_type, target_type, target_id, summary, payload_json, risk, status, requested_by, decided_by, decided_at, decision_note, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [approvalId, user.id, service.org_id, 'referral.send', 'referral', id, `Request referral to ${service.name}.`,
        JSON.stringify({ service: service.name, note: d.note ?? null }), 'medium', 'pending', user.id, null, null, null, nowIso()],
    );
    audit(ctx, 'referral.requested', 'referral', id, { service: service.name, org: service.org_id });
    return { id, approvalId, status: 'awaiting_approval' };
  });

  route('POST', '/events/:id/register', (ctx, p) => {
    const user = requireUser(ctx);
    const ev = ctx.driver.get<Row>(`SELECT * FROM community_events WHERE id = ? AND moderation_status = 'approved'`, [p.id]);
    if (!ev) throw err.notFound('Event not found.');
    const existing = ctx.driver.get<Row>(`SELECT * FROM saved_resources WHERE profile_id = ? AND resource_type = 'event' AND resource_id = ?`, [user.id, ev.id]);
    if (existing) {
      ctx.driver.run(`DELETE FROM saved_resources WHERE id = ?`, [existing.id]);
      audit(ctx, 'event.unregistered', 'community_event', ev.id, {});
      return { registered: false };
    }
    ctx.driver.run(`INSERT INTO saved_resources (id, profile_id, resource_type, resource_id, note, created_at) VALUES (?,?,?,?,?,?)`, [
      uid('sr'), user.id, 'event', ev.id, null, nowIso(),
    ]);
    ctx.driver.run(`UPDATE community_events SET registered = registered + 1 WHERE id = ?`, [ev.id]);
    audit(ctx, 'event.registered', 'community_event', ev.id, {});
    return { registered: true };
  });

  /* -------------------------------- knowledge ------------------------------ */
  route('GET', '/knowledge/search', (ctx, _p, _b, q) => {
    requireUser(ctx);
    const hits = searchKnowledge(ctx.driver, q.q ?? '', {
      jurisdiction: q.jurisdiction,
      category: q.category,
      limit: Math.min(20, Number(q.limit ?? 8)),
    });
    return { query: q.q ?? '', hits };
  });

  route('GET', '/knowledge/sources', (ctx) => {
    requireUser(ctx);
    return ctx.driver.all<Row>(`SELECT * FROM knowledge_sources ORDER BY name`).map((s) => ({ ...rowOut(s), documents: Number(ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM knowledge_documents WHERE source_id = ?`, [s.id])?.c ?? 0) }));
  });

  /* ----------------------------------- AI ---------------------------------- */
  route('GET', '/ai/agents', (ctx) => {
    requireUser(ctx);
    return AGENT_REGISTRY.map((a) => ({
      ...a,
      executions: Number(ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM agent_executions WHERE agent_slug = ?`, [a.slug])?.c ?? 0),
    }));
  });

  route('GET', '/ai/conversations', (ctx) => {
    const user = requireUser(ctx);
    return ctx.driver.all<Row>(
      `SELECT c.*, (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id) AS message_count
       FROM ai_conversations c WHERE c.profile_id = ? AND c.cleared_at IS NULL ORDER BY c.updated_at DESC`,
      [user.id],
    ).map(rowOut);
  });

  route('POST', '/ai/conversations', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ title: z.string().trim().min(1).max(120).optional() }), body ?? {});
    const id = uid('conv');
    ctx.driver.run(`INSERT INTO ai_conversations (id, profile_id, title, created_at, updated_at, cleared_at, retention) VALUES (?,?,?,?,?,?,?)`, [
      id, user.id, d.title ?? 'New conversation', nowIso(), nowIso(), null, 'standard',
    ]);
    audit(ctx, 'ai.conversation_created', 'ai_conversation', id, {});
    return { id };
  });

  route('GET', '/ai/conversations/:id', (ctx, p) => {
    const user = requireUser(ctx);
    const conv = ctx.driver.get<Row>(`SELECT * FROM ai_conversations WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!conv) throw err.notFound('Conversation not found.');
    const messages = ctx.driver.all<Row>(`SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC`, [conv.id]);
    return {
      conversation: rowOut(conv),
      messages: messages.map((m) => ({
        ...rowOut(m),
        sources: parseJson<any[]>(m.sources_json, []),
        context: parseJson<any>(m.context_json, {}),
      })),
    };
  });

  route('POST', '/ai/chat', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(chatSchema, body);
    rateLimit(`ai:${user.id}`, 30, 60_000);
    const prefs = ctx.driver.get<Row>(`SELECT * FROM user_preferences WHERE profile_id = ?`, [user.id]);
    if (prefs && !prefs.ai_enabled) throw err.forbidden('AI assistance is disabled in your preferences.');

    let conversationId = d.conversationId;
    if (conversationId) {
      const conv = ctx.driver.get<Row>(`SELECT * FROM ai_conversations WHERE id = ? AND profile_id = ?`, [conversationId, user.id]);
      if (!conv) throw err.notFound('Conversation not found.');
    } else {
      conversationId = uid('conv');
      ctx.driver.run(`INSERT INTO ai_conversations (id, profile_id, title, created_at, updated_at, cleared_at, retention) VALUES (?,?,?,?,?,?,?)`, [
        conversationId, user.id, d.message.slice(0, 70), nowIso(), nowIso(), null, 'standard',
      ]);
    }

    ctx.driver.run(
      `INSERT INTO ai_messages (id, conversation_id, role, content, agent_slug, sources_json, context_json, confidence, approval_id, is_simulated, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [uid('msg'), conversationId, 'user', d.message, null, null, null, null, null, 0, nowIso()],
    );

    const result = orchestrate(ctx.driver, ctx, user, d.message, conversationId!);

    const messages = ctx.driver.all<Row>(`SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC`, [conversationId]);
    return {
      conversationId,
      result,
      messages: messages.map((m) => ({
        ...rowOut(m),
        sources: parseJson<any[]>(m.sources_json, []),
        context: parseJson<any>(m.context_json, {}),
      })),
    };
  });

  route('POST', '/ai/conversations/:id/clear', (ctx, p) => {
    const user = requireUser(ctx);
    const conv = ctx.driver.get<Row>(`SELECT * FROM ai_conversations WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!conv) throw err.notFound('Conversation not found.');
    ctx.driver.run(`DELETE FROM ai_messages WHERE conversation_id = ?`, [conv.id]);
    ctx.driver.run(`UPDATE ai_conversations SET cleared_at = ? WHERE id = ?`, [nowIso(), conv.id]);
    audit(ctx, 'ai.conversation_cleared', 'ai_conversation', conv.id, {});
    return { ok: true };
  });

  route('DELETE', '/ai/conversations/:id', (ctx, p) => {
    const user = requireUser(ctx);
    const conv = ctx.driver.get<Row>(`SELECT * FROM ai_conversations WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!conv) throw err.notFound('Conversation not found.');
    ctx.driver.run(`DELETE FROM ai_conversations WHERE id = ?`, [conv.id]);
    audit(ctx, 'ai.conversation_deleted', 'ai_conversation', conv.id, {});
    return { ok: true };
  });

  route('GET', '/ai/executions', (ctx) => {
    const user = requireUser(ctx);
    const rows = ctx.driver.all<Row>(
      `SELECT * FROM agent_executions WHERE profile_id = ? ORDER BY created_at DESC LIMIT 30`,
      [user.id],
    );
    return rows.map((r) => ({ ...rowOut(r), steps: parseJson<string[]>(r.steps_json, []) }));
  });

  /* ---------------------------------- memory ------------------------------- */
  route('GET', '/memory', (ctx) => {
    const user = requireUser(ctx);
    return ctx.driver.all<Row>(
      `SELECT * FROM memory_records WHERE profile_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC`,
      [user.id],
    ).map(rowOut);
  });

  route('POST', '/memory', (ctx, _p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ type: z.string().max(40), key: z.string().max(80), value: z.string().max(1000) }), body);
    const id = uid('mem');
    ctx.driver.run(
      `INSERT INTO memory_records (id, profile_id, org_id, type, key, value, source, confidence, retention, created_at, updated_at, deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, user.id, null, d.type, d.key, d.value, 'user', 1, 'standard', nowIso(), nowIso(), null],
    );
    audit(ctx, 'memory.created', 'memory_record', id, { type: d.type });
    return { id };
  });

  route('PATCH', '/memory/:id', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ value: z.string().max(1000) }), body);
    const row = ctx.driver.get<Row>(`SELECT * FROM memory_records WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!row) throw err.notFound('Memory record not found.');
    ctx.driver.run(`UPDATE memory_records SET value = ?, source = 'user', confidence = 1, updated_at = ? WHERE id = ?`, [d.value, nowIso(), row.id]);
    audit(ctx, 'memory.corrected', 'memory_record', row.id, {});
    return { ok: true };
  });

  route('DELETE', '/memory/:id', (ctx, p) => {
    const user = requireUser(ctx);
    const row = ctx.driver.get<Row>(`SELECT * FROM memory_records WHERE id = ? AND profile_id = ?`, [p.id, user.id]);
    if (!row) throw err.notFound('Memory record not found.');
    ctx.driver.run(`UPDATE memory_records SET deleted_at = ? WHERE id = ?`, [nowIso(), row.id]);
    audit(ctx, 'memory.deleted', 'memory_record', row.id, { type: row.type });
    return { ok: true };
  });

  /* -------------------------------- workflows ------------------------------ */
  route('GET', '/workflows', (ctx) => {
    requireUser(ctx);
    return ctx.driver.all<Row>(`SELECT * FROM workflows ORDER BY name`).map((w) => ({
      ...rowOut(w),
      steps: parseJson<any[]>(w.steps_json, []),
      executions: Number(ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM workflow_executions WHERE workflow_id = ?`, [w.id])?.c ?? 0),
    }));
  });

  route('GET', '/workflows/executions', (ctx) => {
    const user = requireUser(ctx);
    const rows = ctx.driver.all<Row>(
      `SELECT e.*, w.name AS workflow_name, w.slug AS workflow_slug FROM workflow_executions e JOIN workflows w ON w.id = e.workflow_id
       WHERE e.profile_id = ? ORDER BY e.started_at DESC LIMIT 40`,
      [user.id],
    );
    return rows.map((r) => ({ ...rowOut(r), steps: parseJson<any[]>(r.steps_json, []) }));
  });

  route('POST', '/workflows/:slug/run', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ note: z.string().max(200).optional() }), body ?? {});
    const result = runWorkflow(ctx.driver, ctx, user, p.slug, d.note ?? 'Manual run from Automations');
    return result;
  });

  /* -------------------------------- approvals ------------------------------ */
  route('GET', '/approvals', (ctx) => {
    const user = requireUser(ctx);
    const rows = ctx.driver.all<Row>(
      `SELECT a.*, p.full_name AS profile_name FROM approval_requests a JOIN profiles p ON p.id = a.profile_id
       WHERE a.profile_id = ? ${user.role === 'org_admin' && user.org_id ? 'OR a.org_id = ?' : ''}
       ORDER BY (a.status = 'pending') DESC, a.created_at DESC`,
      user.role === 'org_admin' && user.org_id ? [user.id, user.org_id] : [user.id],
    );
    return rows.map((r) => ({ ...rowOut(r), payload: parseJson<any>(r.payload_json, {}) }));
  });

  route('POST', '/approvals/:id/decide', (ctx, p, body) => {
    const user = requireUser(ctx);
    const d = parse(z.object({ decision: z.enum(['approved', 'rejected']), note: z.string().max(500).optional() }), body);
    const apr = ctx.driver.get<Row>(`SELECT * FROM approval_requests WHERE id = ?`, [p.id]);
    if (!apr) throw err.notFound('Approval not found.');
    const isOwner = apr.profile_id === user.id;
    const isOrgApprover = user.role === 'org_admin' && user.org_id && apr.org_id === user.org_id;
    const isAdmin = user.role === 'platform_admin';
    if (!isOwner && !isOrgApprover && !isAdmin) throw err.forbidden('You cannot decide this approval.');
    if (apr.status !== 'pending') throw err.conflict('This approval has already been decided.');

    ctx.driver.run(`UPDATE approval_requests SET status = ?, decided_by = ?, decided_at = ?, decision_note = ? WHERE id = ?`, [
      d.decision, user.id, nowIso(), d.note ?? null, apr.id,
    ]);

    let followUp: any = null;
    if (apr.target_type === 'workflow_execution') {
      followUp = resumeWorkflow(ctx.driver, ctx, { ...user, id: apr.profile_id }, apr.target_id, d.decision);
    }
    if (apr.target_type === 'referral') {
      ctx.driver.run(`UPDATE referrals SET status = ?, approved_by = ?, updated_at = ? WHERE id = ?`, [
        d.decision === 'approved' ? 'sent' : 'declined', user.id, nowIso(), apr.target_id,
      ]);
    }
    if (apr.action_type === 'cv.update' && d.decision === 'approved') {
      const payload = parseJson<{ after?: string }>(apr.payload_json, {});
      if (payload.after) {
        ctx.driver.run(`UPDATE career_profiles SET summary = ?, updated_at = ? WHERE profile_id = ?`, [payload.after, nowIso(), apr.profile_id]);
      }
    }
    if (apr.action_type === 'application.share' && d.decision === 'approved') {
      ctx.driver.run(`UPDATE job_applications SET consent_at = COALESCE(consent_at, ?) WHERE id = ?`, [nowIso(), apr.target_id]);
    }

    ctx.driver.run(
      `INSERT INTO notifications (id, profile_id, type, title, body, href, severity, read_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      [uid('ntf'), apr.profile_id, 'approval', `Approval ${d.decision}: ${apr.action_type}`, apr.summary, '/app/settings', d.decision === 'approved' ? 'success' : 'warning', null, nowIso()],
    );
    audit(ctx, `approval.${d.decision}`, 'approval_request', apr.id, { action: apr.action_type, note: d.note ?? null });
    return { ok: true, followUp };
  });

  /* ------------------------------ notifications ---------------------------- */
  route('GET', '/notifications', (ctx) => {
    const user = requireUser(ctx);
    return ctx.driver.all<Row>(`SELECT * FROM notifications WHERE profile_id = ? ORDER BY created_at DESC LIMIT 50`, [user.id]).map(rowOut);
  });

  route('POST', '/notifications/:id/read', (ctx, p) => {
    const user = requireUser(ctx);
    ctx.driver.run(`UPDATE notifications SET read_at = ? WHERE id = ? AND profile_id = ?`, [nowIso(), p.id, user.id]);
    return { ok: true };
  });

  route('POST', '/notifications/read-all', (ctx) => {
    const user = requireUser(ctx);
    ctx.driver.run(`UPDATE notifications SET read_at = ? WHERE profile_id = ? AND read_at IS NULL`, [nowIso(), user.id]);
    return { ok: true };
  });

  /* --------------------------------- portals ------------------------------- */
  route('GET', '/portal/professional', (ctx) => {
    const user = requireRole(ctx, ['professional', 'org_admin', 'platform_admin']);
    const cases = ctx.driver.all<Row>(
      `SELECT c.*, p.full_name AS client_name, p.email AS client_email FROM immigration_cases c
       JOIN profiles p ON p.id = c.owner_id
       WHERE c.assigned_professional_id = ? OR c.org_id = ? ORDER BY c.updated_at DESC`,
      [user.id, user.org_id],
    ).filter((c) => canReadCase(ctx.driver, user, c));
    const clientIds = [...new Set(cases.map((c) => c.owner_id))];
    return {
      cases: cases.map((c) => {
        const checklist = ctx.driver.all<Row>(`SELECT * FROM document_checklists WHERE case_id = ?`, [c.id]);
        const missing = checklist.filter((i) => i.required && i.status === 'missing').length;
        return { ...rowOut(c), readiness: checklist.length ? Math.round(((checklist.length - missing) / checklist.length) * 100) : 0, missing };
      }),
      clients: clientIds.map((id) => {
        const p = ctx.driver.get<Row>(`SELECT id, full_name, email, language FROM profiles WHERE id = ?`, [id]);
        const docs = ctx.driver.all<Row>(`SELECT id, title, category, status, expires_at FROM documents WHERE owner_id = ? AND deleted_at IS NULL`, [id]);
        return { ...rowOut(p), documents: docs.map(rowOut) };
      }),
      pendingNotes: Number(
        ctx.driver.get<{ c: number }>(
          `SELECT COUNT(*) AS c FROM case_notes n JOIN immigration_cases c ON c.id = n.case_id WHERE c.assigned_professional_id = ? AND n.visibility = 'shared'`,
          [user.id],
        )?.c ?? 0,
      ),
    };
  });

  route('GET', '/portal/nonprofit', (ctx) => {
    const user = requireRole(ctx, ['case_worker', 'org_admin', 'platform_admin']);
    if (!user.org_id) throw err.forbidden('No organization is attached to this account.');
    const referrals = ctx.driver.all<Row>(
      `SELECT r.*, p.full_name AS client_name, s.name AS service_name FROM referrals r
       JOIN profiles p ON p.id = r.profile_id LEFT JOIN nonprofit_services s ON s.id = r.service_id
       WHERE r.org_id = ? ORDER BY r.created_at DESC`,
      [user.org_id],
    );
    const members = ctx.driver.all<Row>(
      `SELECT p.id, p.full_name, p.email, p.role, om.role AS org_role FROM organization_members om JOIN profiles p ON p.id = om.profile_id WHERE om.org_id = ?`,
      [user.org_id],
    );
    return {
      organization: rowOut(ctx.driver.get<Row>(`SELECT * FROM organizations WHERE id = ?`, [user.org_id])),
      referrals: referrals.map(rowOut),
      beneficiaries: [...new Set(referrals.map((r) => r.profile_id))].map((id) => {
        const p = ctx.driver.get<Row>(`SELECT id, full_name, email, language FROM profiles WHERE id = ?`, [id]);
        const refs = referrals.filter((r) => r.profile_id === id);
        return { ...rowOut(p), referrals: refs.length, status: refs[0]?.status ?? 'none' };
      }),
      members: members.map(rowOut),
      services: ctx.driver.all<Row>(`SELECT * FROM nonprofit_services WHERE org_id = ?`, [user.org_id]).map(rowOut),
      events: ctx.driver.all<Row>(`SELECT * FROM community_events WHERE org_id = ? ORDER BY starts_at`, [user.org_id]).map(rowOut),
      metrics: {
        activeReferrals: referrals.filter((r) => ['sent', 'accepted'].includes(r.status)).length,
        pendingReferrals: referrals.filter((r) => r.status === 'awaiting_approval').length,
        beneficiaries: new Set(referrals.map((r) => r.profile_id)).size,
      },
    };
  });

  route('GET', '/portal/recruiter', (ctx) => {
    const user = requireRole(ctx, ['recruiter', 'org_admin', 'platform_admin']);
    const apps = ctx.driver.all<Row>(
      `SELECT a.*, j.title AS job_title, j.employer, p.full_name AS candidate_name, p.language
       FROM job_applications a JOIN job_listings j ON j.id = a.job_id JOIN profiles p ON p.id = a.profile_id
       WHERE a.shared_with_org_id = ? AND a.consent_at IS NOT NULL ORDER BY a.updated_at DESC`,
      [user.org_id],
    );
    return {
      organization: rowOut(ctx.driver.get<Row>(`SELECT * FROM organizations WHERE id = ?`, [user.org_id])),
      applications: apps.map((a) => ({
        ...rowOut(a),
        candidate: {
          name: a.candidate_name,
          // Contact details intentionally withheld until a further consent step in a production build.
          email: 'withheld — requires additional candidate consent',
          language: a.language,
        },
      })),
      jobs: ctx.driver.all<Row>(`SELECT * FROM job_listings WHERE org_id = ?`, [user.org_id]).map(rowOut),
      consentPolicy: 'Only applications where the candidate explicitly shared their profile are visible. Contact details are withheld by design.',
    };
  });

  route('PATCH', '/portal/recruiter/applications/:id', (ctx, p, body) => {
    const user = requireRole(ctx, ['recruiter', 'org_admin']);
    const d = parse(z.object({ status: z.enum(['SCREENING', 'INTERVIEW', 'OFFER_RECEIVED', 'REJECTED']) }), body);
    const app = ctx.driver.get<Row>(`SELECT * FROM job_applications WHERE id = ? AND shared_with_org_id = ? AND consent_at IS NOT NULL`, [p.id, user.org_id]);
    if (!app) throw err.forbidden('This application is not shared with your organization.');
    ctx.driver.run(`UPDATE job_applications SET status = ?, updated_at = ? WHERE id = ?`, [d.status, nowIso(), app.id]);
    audit(ctx, 'application.stage_changed', 'job_application', app.id, { status: d.status, by: 'recruiter' });
    ctx.driver.run(`INSERT INTO notifications (id, profile_id, type, title, body, href, severity, read_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)`, [
      uid('ntf'), app.profile_id, 'application', `Application update: ${d.status.replace(/_/g, ' ').toLowerCase()}`, 'A recruiter you shared your profile with updated your application stage.', '/app/career', 'info', null, nowIso(),
    ]);
    return { ok: true };
  });

  /* ---------------------------------- admin -------------------------------- */
  route('GET', '/admin/overview', (ctx) => {
    requireRole(ctx, ['platform_admin', 'org_admin']);
    const counts = (sql: string, params: any[] = []) => Number(ctx.driver.get<{ c: number }>(sql, params)?.c ?? 0);
    const byStatus = ctx.driver.all<Row>(`SELECT status, COUNT(*) AS c FROM immigration_cases GROUP BY status`);
    const byAction = ctx.driver.all<Row>(`SELECT action, COUNT(*) AS c FROM audit_logs GROUP BY action ORDER BY c DESC LIMIT 8`);
    const agentUsage = ctx.driver.all<Row>(`SELECT agent_slug, COUNT(*) AS c, AVG(latency_ms) AS avg_ms FROM agent_executions GROUP BY agent_slug`);
    return {
      users: counts(`SELECT COUNT(*) AS c FROM profiles`),
      organizations: counts(`SELECT COUNT(*) AS c FROM organizations`),
      cases: counts(`SELECT COUNT(*) AS c FROM immigration_cases`),
      documents: counts(`SELECT COUNT(*) AS c FROM documents WHERE deleted_at IS NULL`),
      conversations: counts(`SELECT COUNT(*) AS c FROM ai_conversations`),
      agentRuns: counts(`SELECT COUNT(*) AS c FROM agent_executions`),
      workflowRuns: counts(`SELECT COUNT(*) AS c FROM workflow_executions`),
      pendingApprovals: counts(`SELECT COUNT(*) AS c FROM approval_requests WHERE status = 'pending'`),
      auditEvents: counts(`SELECT COUNT(*) AS c FROM audit_logs`),
      caseStatus: byStatus.map((r) => ({ status: r.status, count: Number(r.c) })),
      topActions: byAction.map((r) => ({ action: r.action, count: Number(r.c) })),
      agentUsage: agentUsage.map((r) => ({ agent: r.agent_slug, runs: Number(r.c), avgMs: Math.round(Number(r.avg_ms ?? 0)) })),
      knowledge: knowledgeHealth(ctx.driver),
      integrations: INTEGRATIONS,
      runtime: options.runtime ?? crypto.runtime,
    };
  });

  route('GET', '/admin/users', (ctx) => {
    requireRole(ctx, ['platform_admin']);
    return ctx.driver.all<Row>(
      `SELECT p.id, p.email, p.full_name, p.role, p.org_id, p.language, p.status, p.is_demo, p.created_at, p.last_login_at, o.name AS org_name
       FROM profiles p LEFT JOIN organizations o ON o.id = p.org_id ORDER BY p.created_at`,
    ).map(rowOut);
  });

  route('PATCH', '/admin/users/:id/role', (ctx, p, body) => {
    const admin = requireRole(ctx, ['platform_admin']);
    const d = parse(z.object({ role: z.enum(['immigrant', 'professional', 'case_worker', 'recruiter', 'org_admin', 'platform_admin', 'demo']) }), body);
    const target = ctx.driver.get<Row>(`SELECT * FROM profiles WHERE id = ?`, [p.id]);
    if (!target) throw err.notFound('User not found.');
    if (target.id === admin.id && d.role !== 'platform_admin') throw err.badRequest('You cannot remove your own admin role.');
    ctx.driver.run(`UPDATE profiles SET role = ? WHERE id = ?`, [d.role, target.id]);
    audit(ctx, 'admin.role_changed', 'profile', target.id, { from: target.role, to: d.role });
    return { ok: true };
  });

  route('GET', '/admin/audit', (ctx, _p, _b, q) => {
    requireRole(ctx, ['platform_admin', 'org_admin']);
    const limit = Math.min(200, Number(q.limit ?? 60));
    const rows = ctx.driver.all<Row>(
      `SELECT a.*, p.full_name AS actor_name FROM audit_logs a LEFT JOIN profiles p ON p.id = a.actor_id ORDER BY a.created_at DESC LIMIT ?`,
      [limit],
    );
    let out = rows;
    if (q.q) {
      const n = q.q.toLowerCase();
      out = out.filter((r) => `${r.action} ${r.entity_type} ${r.entity_id} ${r.actor_name ?? ''} ${r.actor_role ?? ''}`.toLowerCase().includes(n));
    }
    if (q.action) out = out.filter((r) => r.action === q.action);
    return out.map((r) => ({ ...rowOut(r), metadata: parseJson<any>(r.metadata_json, {}) }));
  });

  route('GET', '/admin/sources', (ctx) => {
    requireRole(ctx, ['platform_admin', 'org_admin']);
    return ctx.driver.all<Row>(`SELECT * FROM knowledge_sources ORDER BY name`).map((s) => ({
      ...rowOut(s),
      documents: Number(ctx.driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM knowledge_documents WHERE source_id = ?`, [s.id])?.c ?? 0),
    }));
  });

  route('POST', '/admin/sources/:id/verify', (ctx, p) => {
    requireRole(ctx, ['platform_admin']);
    const src = ctx.driver.get<Row>(`SELECT * FROM knowledge_sources WHERE id = ?`, [p.id]);
    if (!src) throw err.notFound('Source not found.');
    ctx.driver.run(`UPDATE knowledge_sources SET verified_at = ?, status = 'active' WHERE id = ?`, [nowIso(), src.id]);
    ctx.driver.run(`UPDATE knowledge_documents SET verified_at = ? WHERE source_id = ?`, [nowIso(), src.id]);
    audit(ctx, 'admin.source_verified', 'knowledge_source', src.id, {});
    return { ok: true };
  });

  /* -------------------------------- analytics ------------------------------ */
  route('GET', '/analytics', (ctx) => {
    const user = requireUser(ctx);
    const c = loadAuthorizedContext(ctx.driver, user);
    const caseStatus = c.cases.map((k) => ({ title: k.title.split('—')[0].trim(), status: k.status }));
    const learningByCourse = new Map<string, { done: number; total: number; minutes: number }>();
    for (const l of c.learning) {
      const entry = learningByCourse.get(l.course_title) ?? { done: 0, total: 0, minutes: 0 };
      entry.total += 1;
      if (l.status === 'done') entry.done += 1;
      entry.minutes += Number(l.minutes ?? 0);
      learningByCourse.set(l.course_title, entry);
    }
    const appsByStatus = new Map<string, number>();
    for (const a of c.applications) appsByStatus.set(a.status, (appsByStatus.get(a.status) ?? 0) + 1);
    const readiness = c.cases.map((k) => {
      const items = c.checklists.filter((i) => i.case_id === k.id);
      const missing = items.filter((i) => i.required && i.status === 'missing').length;
      return { title: k.title.split('—')[0].trim(), readiness: items.length ? Math.round(((items.length - missing) / items.length) * 100) : 0 };
    });
    return {
      tasks: {
        done: c.tasks.filter((t) => t.status === 'done').length,
        open: c.tasks.filter((t) => t.status !== 'done').length,
      },
      caseStatus,
      readiness,
      learning: [...learningByCourse.entries()].map(([course, v]) => ({ course, ...v, percent: v.total ? Math.round((v.done / v.total) * 100) : 0 })),
      applications: [...appsByStatus.entries()].map(([status, count]) => ({ status, count })),
      documentsByCategory: Object.entries(
        c.documents.reduce<Record<string, number>>((acc, d) => {
          acc[d.category] = (acc[d.category] ?? 0) + 1;
          return acc;
        }, {}),
      ).map(([category, count]) => ({ category, count })),
      goals: c.goals.map((g) => ({ title: g.title, progress: g.progress, status: g.status })),
    };
  });

  /* ---------------------------------- audit -------------------------------- */
  route('GET', '/audit/public', (ctx, _p, _b, q) => {
    const rows = ctx.driver.all<Row>(
      `SELECT a.id, a.action, a.entity_type, a.entity_id, a.actor_role, a.metadata_json, a.created_at
       FROM audit_logs a ORDER BY a.created_at DESC LIMIT 120`,
    );
    let out = rows;
    if (q.q) {
      const n = q.q.toLowerCase();
      out = out.filter((r) => `${r.action} ${r.entity_type} ${r.entity_id} ${r.actor_role}`.toLowerCase().includes(n));
    }
    return out.map((r) => ({
      id: r.id,
      action: r.action,
      entityType: r.entity_type,
      entityId: r.entity_id,
      actorRole: r.actor_role,
      metadata: parseJson<any>(r.metadata_json, {}),
      createdAt: r.created_at,
    }));
  });

  /* ------------------------------- dispatcher ------------------------------ */
  function handle(req: ApiRequest): ApiResponse {
    const urlPath = (req.path || '/').replace(/\/+$/, '') || '/';
    const method = (req.method || 'GET').toUpperCase();
    const match = ROUTES.find((r) => r.method === method && r.regex.test(urlPath));
    if (!match) return { status: 404, body: { error: 'NOT_FOUND', message: `No route for ${method} ${urlPath}` } };
    const raw = match.regex.exec(urlPath)!;
    const params: Record<string, string> = {};
    match.keys.forEach((k, i) => (params[k] = decodeURIComponent(raw[i + 1])));

    let user: SessionUser | null = null;
    try {
      user = resolveSession(driver, crypto, req.token ?? null);
    } catch {
      user = null;
    }
    const ctx: ApiContext = {
      driver,
      crypto,
      user,
      token: req.token ?? null,
      ip: req.ip,
      userAgent: req.userAgent,
      demoMode,
    };
    try {
      const body = typeof req.body === 'string' ? safeJson(req.body) : req.body ?? {};
      const result = match.handler(ctx, params, body, (req.query ?? {}) as Record<string, string>);
      if (result === undefined) return { status: 200, body: { ok: true } };
      return { status: 200, body: result };
    } catch (e: any) {
      if (e instanceof ApiError) {
        return { status: e.status, body: { error: e.code, message: e.message } };
      }
      if (e?.code === 'SQLITE_CONSTRAINT_UNIQUE' || String(e?.message).includes('UNIQUE constraint failed')) {
        return { status: 409, body: { error: 'CONFLICT', message: 'That record already exists.' } };
      }
      if (e?.name === 'ZodError') {
        return { status: 400, body: { error: 'BAD_REQUEST', message: 'Invalid input.' } };
      }
      // Safe error: never leak internals to the client.
      if (typeof console !== 'undefined') console.error('[digonto:api]', e);
      return { status: 500, body: { error: 'INTERNAL', message: 'Something went wrong. The event was not applied.' } };
    }
  }

  return {
    handle,
    driver,
    seeded: seedResult.seeded,
    routes: ROUTES.map((r) => ({ method: r.method, pattern: r.regex.source })),
    workflowCatalog: WORKFLOW_CATALOG,
  };
}

function safeJson(value: string): any {
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

export type Api = ReturnType<typeof createApi>;
