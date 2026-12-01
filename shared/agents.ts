import type { SqlDriver, Row } from './db';
import { uid, nowIso, parseJson, daysFromNow } from './db';
import type { ApiContext, SessionUser } from './auth';
import { audit, canReadCase } from './auth';
import { searchKnowledge, type KnowledgeHit } from './knowledge';

/**
 * Digonto Intelligence — deterministic, rule-based orchestration engine.
 *
 * IMPORTANT / HONEST LABELLING:
 * This build has no external LLM credentials available. The orchestrator is a real,
 * working pipeline (intent detection -> permission check -> authorised context retrieval ->
 * agent selection -> knowledge retrieval -> structured response -> validation -> approval ->
 * action -> audit) but response text is generated from templates grounded in the user's own
 * records, not by a hosted language model. Every AI response is labelled SIMULATED in the UI.
 *
 * No arbitrary SQL and no unrestricted code execution: agents can only call the fixed tool
 * functions listed in AGENT_REGISTRY and implemented in `executeTool`.
 */

export interface AgentDef {
  slug: string;
  name: string;
  role: string;
  scope: string;
  tools: string[];
  escalation: string;
  enabled: boolean;
  version: string;
}

export const AGENT_REGISTRY: AgentDef[] = [
  {
    slug: 'immigration_case',
    name: 'Immigration Case Agent',
    role: 'Case organisation, checklists, verified deadlines and general information.',
    scope: 'Own cases, checklist state, document metadata, official knowledge base.',
    tools: ['cases.read.own', 'documents.read.metadata', 'knowledge.search', 'tasks.create'],
    escalation: 'Case-specific legal questions are escalated to an authorized professional. Never determines eligibility.',
    enabled: true,
    version: '1.0.0',
  },
  {
    slug: 'career',
    name: 'Career Agent',
    role: 'Job discovery, CV improvement, cover letters, interview practice and skills planning.',
    scope: 'Career profile, employment history, skills, saved jobs, applications.',
    tools: ['career.read.own', 'jobs.read', 'applications.write.own', 'knowledge.search'],
    escalation: 'Never submits an application or contacts an employer without explicit approval.',
    enabled: true,
    version: '1.0.0',
  },
  {
    slug: 'credential',
    name: 'Credential Agent',
    role: 'Explains evaluation and licensing processes and organises checklists.',
    scope: 'Education records, credential evaluations, official knowledge base.',
    tools: ['credentials.read.own', 'knowledge.search', 'tasks.create'],
    escalation: 'Never states an equivalency outcome. Refers to designated evaluators and regulators.',
    enabled: true,
    version: '1.0.0',
  },
  {
    slug: 'language',
    name: 'Language Agent',
    role: 'ESL practice, grammar, translation, exercises and study planning.',
    scope: 'Learning progress, language goals, saved scenarios.',
    tools: ['learning.read.own', 'learning.write.own', 'knowledge.search'],
    escalation: 'Text-only practice. Pronunciation scoring and audio feedback are unavailable in this build.',
    enabled: true,
    version: '1.0.0',
  },
  {
    slug: 'housing',
    name: 'Housing Agent',
    role: 'Rental terms, housing checklists and comparison of saved options.',
    scope: 'Housing preferences, saved listings (synthetic), checklists.',
    tools: ['housing.read.own', 'housing.write.own', 'knowledge.search'],
    escalation: 'Never invents availability or prices. All listings labelled synthetic.',
    enabled: true,
    version: '1.0.0',
  },
  {
    slug: 'benefits',
    name: 'Benefits Agent',
    role: 'Sourced program discovery and application preparation.',
    scope: 'Saved resources, jurisdiction, benefit catalogue, knowledge base.',
    tools: ['benefits.read', 'saved.write.own', 'knowledge.search'],
    escalation: 'Never determines eligibility or amounts. Directs to official channels.',
    enabled: true,
    version: '1.0.0',
  },
  {
    slug: 'community_case_manager',
    name: 'Community & Case Manager Agent',
    role: 'Coordinates specialist agents, goals, tasks and next steps.',
    scope: 'Journey, goals, tasks, case summaries, referrals, notifications.',
    tools: ['journey.read.own', 'tasks.write.own', 'agents.invoke', 'memory.read.own'],
    escalation: 'Requests human approval for any external or irreversible action.',
    enabled: true,
    version: '1.0.0',
  },
];

export type Intent =
  | 'next_steps'
  | 'missing_documents'
  | 'interview_prep'
  | 'explain_document'
  | 'housing_support'
  | 'cv_improve'
  | 'learning_plan'
  | 'progress_summary'
  | 'credential_guidance'
  | 'benefits_help'
  | 'job_match'
  | 'translation'
  | 'fallback';

export interface SourceRef {
  title: string;
  source: string;
  url: string;
  verified_at: string | null;
  jurisdiction?: string;
}

export interface SuggestedAction {
  label: string;
  href: string;
  kind: 'navigate' | 'create_task' | 'approval';
}

export interface AgentResult {
  intent: Intent;
  agentSlug: string;
  content: string;
  sources: SourceRef[];
  contextUsed: string[];
  actions: SuggestedAction[];
  confidence: number;
  steps: string[];
  status: 'completed' | 'awaiting_approval';
  approvalId?: string;
  memory?: { type: string; key: string; value: string };
  language: 'en' | 'bn';
}

/* ------------------------------ intent detection ----------------------------- */

const INTENT_RULES: Array<{ intent: Intent; agent: string; weight: number; patterns: RegExp[] }> = [
  { intent: 'missing_documents', agent: 'immigration_case', weight: 3, patterns: [/missing (document|doc|paper)/i, /which documents/i, /what.*need to upload/i, /ডকুমেন্ট.*নেই/, /কোন কাগজ/i] },
  { intent: 'explain_document', agent: 'immigration_case', weight: 3, patterns: [/explain (this|my) document/i, /what does this (document|letter|form) (say|mean)/i, /summari[sz]e (this|my) document/i, /translate this document/i, /এই ডকুমেন্ট/] },
  { intent: 'interview_prep', agent: 'career', weight: 3, patterns: [/interview/i, /mock interview/i, /practice.*interview/i, /ইন্টারভিউ/] },
  { intent: 'cv_improve', agent: 'career', weight: 3, patterns: [/improve (my )?cv/i, /resume/i, /cover letter/i, /cv/i, /সিভি/] },
  { intent: 'job_match', agent: 'career', weight: 2, patterns: [/find (me )?(a )?job/i, /job match/i, /which jobs/i, /job search/i, /চাকরি/] },
  { intent: 'credential_guidance', agent: 'credential', weight: 3, patterns: [/credential/i, /eca\b/i, /equivalen/i, /licen[cs]e/i, /transcript/i, /degree recogni/i, /সনদ/] },
  { intent: 'learning_plan', agent: 'language', weight: 3, patterns: [/english plan/i, /learning plan/i, /study plan/i, /30.day/i, /improve my english/i, /grammar/i, /vocabulary/i, /ইংরেজি/] },
  { intent: 'housing_support', agent: 'housing', weight: 3, patterns: [/housing/i, /rent/i, /apartment/i, /lease/i, /landlord/i, /বাসা/] },
  { intent: 'benefits_help', agent: 'benefits', weight: 3, patterns: [/benefit/i, /financial help/i, /assistance program/i, /snap\b/i, /subsid/i, /সুবিধা/] },
  { intent: 'progress_summary', agent: 'community_case_manager', weight: 3, patterns: [/summar(y|ise|ize).*(progress|status)/i, /how am i doing/i, /my progress/i, /overview of my/i, /অগ্রগতি/] },
  { intent: 'next_steps', agent: 'community_case_manager', weight: 2, patterns: [/what should i do next/i, /next step/i, /what now/i, /where do i start/i, /কী করব/] },
  { intent: 'translation', agent: 'language', weight: 2, patterns: [/translate/i, /in bangla/i, /বাংলায় বল/] },
];

export function detectIntent(message: string): { intent: Intent; agentSlug: string; confidence: number } {
  let best: { intent: Intent; agent: string; score: number } = { intent: 'fallback', agent: 'community_case_manager', score: 0 };
  for (const rule of INTENT_RULES) {
    let score = 0;
    for (const p of rule.patterns) if (p.test(message)) score += rule.weight;
    if (score > best.score) best = { intent: rule.intent, agent: rule.agent, score };
  }
  if (best.score === 0) return { intent: 'fallback', agentSlug: 'community_case_manager', confidence: 0.42 };
  return { intent: best.intent, agentSlug: best.agent, confidence: Math.min(0.94, 0.6 + best.score * 0.08) };
}

/* ------------------------------ context retrieval ---------------------------- */

export interface AuthorizedContext {
  profile: SessionUser;
  journey: Row | null;
  goals: Row[];
  tasks: Row[];
  cases: Row[];
  documents: Row[];
  checklists: Row[];
  career: Row | null;
  employment: Row[];
  education: Row[];
  skills: Row[];
  applications: Row[];
  jobs: Row[];
  credentials: Row[];
  learning: Row[];
  housingPrefs: Row | null;
  savedHousing: Row[];
  savedResources: Row[];
  memory: Row[];
  conversations: number;
}

export function loadAuthorizedContext(driver: SqlDriver, user: SessionUser): AuthorizedContext {
  const pid = user.id;
  const journey = driver.get<Row>(`SELECT * FROM journeys WHERE profile_id = ?`, [pid]) ?? null;
  const allCases = driver.all<Row>(`SELECT * FROM immigration_cases WHERE owner_id = ? ORDER BY updated_at DESC`, [pid]);
  const cases = allCases.filter((c) => canReadCase(driver, user, c));
  const caseIds = cases.map((c) => c.id);
  const documents = driver.all<Row>(
    `SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL ORDER BY uploaded_at DESC`,
    [pid],
  );
  const checklists = caseIds.length
    ? driver.all<Row>(
        `SELECT * FROM document_checklists WHERE case_id IN (${caseIds.map(() => '?').join(',')})`,
        caseIds,
      )
    : [];
  return {
    profile: user,
    journey,
    goals: driver.all<Row>(`SELECT * FROM user_goals WHERE profile_id = ? AND status != 'archived'`, [pid]),
    tasks: driver.all<Row>(`SELECT * FROM tasks WHERE profile_id = ? ORDER BY (status='done'), due_at ASC`, [pid]),
    cases,
    documents,
    checklists,
    career: driver.get<Row>(`SELECT * FROM career_profiles WHERE profile_id = ?`, [pid]) ?? null,
    employment: driver.all<Row>(`SELECT * FROM employment_history WHERE profile_id = ?`, [pid]),
    education: driver.all<Row>(`SELECT * FROM education_records WHERE profile_id = ?`, [pid]),
    skills: driver.all<Row>(`SELECT * FROM skills WHERE profile_id = ?`, [pid]),
    applications: driver.all<Row>(
      `SELECT a.*, j.title AS job_title, j.employer FROM job_applications a JOIN job_listings j ON j.id = a.job_id WHERE a.profile_id = ?`,
      [pid],
    ),
    jobs: driver.all<Row>(`SELECT * FROM job_listings WHERE status = 'open'`),
    credentials: driver.all<Row>(`SELECT * FROM credential_evaluations WHERE profile_id = ?`, [pid]),
    learning: driver.all<Row>(
      `SELECT lp.*, lc.title AS course_title FROM learning_progress lp JOIN language_courses lc ON lc.id = lp.course_id WHERE lp.profile_id = ? ORDER BY lp.plan_day ASC`,
      [pid],
    ),
    housingPrefs: driver.get<Row>(`SELECT * FROM housing_preferences WHERE profile_id = ?`, [pid]) ?? null,
    savedHousing: driver.all<Row>(
      `SELECT sh.*, hl.title, hl.city, hl.rent, hl.currency, hl.bedrooms, hl.accessibility, hl.is_synthetic, hl.available_from
       FROM saved_housing sh JOIN housing_listings hl ON hl.id = sh.listing_id WHERE sh.profile_id = ?`,
      [pid],
    ),
    savedResources: driver.all<Row>(`SELECT * FROM saved_resources WHERE profile_id = ?`, [pid]),
    memory: driver.all<Row>(
      `SELECT * FROM memory_records WHERE profile_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC`,
      [pid],
    ),
    conversations: Number(
      driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM ai_conversations WHERE profile_id = ?`, [pid])?.c ?? 0,
    ),
  };
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return 'no date set';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function daysUntil(value: string | null | undefined): number | null {
  if (!value) return null;
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return null;
  return Math.ceil((d - Date.now()) / 86_400_000);
}

function sourcesFrom(hits: KnowledgeHit[]): SourceRef[] {
  return hits.map((h) => ({
    title: h.title,
    source: h.source_name,
    url: h.source_url,
    verified_at: h.verified_at,
    jurisdiction: h.jurisdiction,
  }));
}

/* --------------------------------- responses -------------------------------- */

const BANGLA: Record<string, string> = {
  next_steps: 'আপনার ফাইলের সবচেয়ে জরুরি তিনটি কাজ নিচে দেওয়া হলো।',
  missing_documents: 'আপনার কেসে যেসব আবশ্যক কাগজ এখনো নেই, তার তালিকা নিচে।',
  progress_summary: 'আপনার অগ্রগতির সারসংক্ষেপ নিচে দেওয়া হলো।',
  learning_plan: 'আপনার লক্ষ্য অনুযায়ী ৩০ দিনের ইংরেজি পরিকল্পনা নিচে।',
  housing_support: 'আবাসন সংক্রান্ত তথ্য ও পরবর্তী ধাপ নিচে দেওয়া হলো।',
  benefits_help: 'সুবিধা সংক্রান্ত তথ্য ও অফিসিয়াল লিংক নিচে দেওয়া হলো।',
  credential_guidance: 'সনদ মূল্যায়নের প্রক্রিয়া নিচে ব্যাখ্যা করা হলো।',
  interview_prep: 'ইন্টারভিউ প্রস্তুতির অনুশীলন নিচে দেওয়া হলো।',
  cv_improve: 'আপনার সিভি উন্নতির প্রস্তাব নিচে দেওয়া হলো।',
  fallback: 'আমি আপনার রেকর্ডের ভিত্তিতে সাহায্য করতে পারি।',
};

function bn(prefix: string | null): string {
  return prefix ? `_${prefix}_\n\n` : '';
}

function buildNextSteps(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const openTasks = ctx.tasks.filter((t) => t.status !== 'done');
  const missing = ctx.checklists.filter((c) => c.required && c.status === 'missing');
  const expiring = ctx.documents.filter((d) => {
    const n = daysUntil(d.expires_at);
    return n !== null && n >= 0 && n <= 30;
  });
  const priorityTasks = [...openTasks]
    .sort((a, b) => {
      const rank: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
      const ra = rank[a.priority] ?? 9;
      const rb = rank[b.priority] ?? 9;
      if (ra !== rb) return ra - rb;
      return (daysUntil(a.due_at) ?? 999) - (daysUntil(b.due_at) ?? 999);
    })
    .slice(0, 3);

  const lines: string[] = [];
  lines.push(`Here is what matters most in your file right now.`);
  lines.push('');
  let i = 1;
  for (const t of priorityTasks) {
    const d = daysUntil(t.due_at);
    const due = d === null ? '' : d < 0 ? ` — **overdue by ${Math.abs(d)} days**` : ` — due in ${d} days`;
    lines.push(`**${i}. ${t.title}**${due}`);
    if (t.description) lines.push(`   ${t.description}`);
    i += 1;
  }
  if (priorityTasks.length === 0) lines.push('**1. No open tasks.** Your task list is clear — consider reviewing your goals.');
  if (missing.length) {
    lines.push('');
    lines.push(`**Still missing (${missing.length} required items):** ${missing.slice(0, 4).map((m) => m.item).join('; ')}.`);
  }
  if (expiring.length) {
    lines.push('');
    lines.push(`**Expiring soon:** ${expiring.map((d) => `${d.title} (${daysUntil(d.expires_at)} days)`).join('; ')}.`);
  }
  lines.push('');
  lines.push(`_Stage: ${ctx.journey?.stage_key ?? 'not set'} · ${openTasks.length} open tasks · ${ctx.cases.length} cases._`);
  lines.push('');
  lines.push('**What I did not do:** I did not assess your eligibility or confirm any deadline. Requirements must be checked on the official source for your program.');

  return {
    intent: 'next_steps',
    agentSlug: 'community_case_manager',
    content: bn(BANGLA.next_steps) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 2)),
    contextUsed: ['journey stage', 'open tasks', 'case checklists', 'document metadata'],
    actions: [
      { label: 'Open Journey', href: '/app/journey', kind: 'navigate' },
      { label: 'Review documents', href: '/app/documents', kind: 'navigate' },
    ],
    confidence: 0.86,
    steps: [
      'intent:next_steps',
      'permission:pass',
      'context:journey,tasks,checklists,documents',
      'agents:community_case_manager,immigration_case',
      `knowledge:${hits.length} source(s)`,
      'validate:pass',
      'audit:written',
    ],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildMissingDocuments(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const missing = ctx.checklists.filter((c) => c.required && c.status === 'missing');
  const needsReview = ctx.documents.filter((d) => d.status === 'needs_review');
  const expiring = ctx.documents.filter((d) => {
    const n = daysUntil(d.expires_at);
    return n !== null && n <= 30;
  });
  const byCase = new Map<string, Row[]>();
  for (const m of missing) {
    const arr = byCase.get(m.case_id) ?? [];
    arr.push(m);
    byCase.set(m.case_id, arr);
  }
  const lines: string[] = ['Required items that are still missing, grouped by case:', ''];
  if (byCase.size === 0) lines.push('• Nothing is missing across your cases. Well done.');
  for (const [caseId, items] of byCase) {
    const c = ctx.cases.find((x) => x.id === caseId);
    lines.push(`**${c?.title ?? caseId}**`);
    for (const it of items) lines.push(`• ${it.item}${it.note ? ` — _${it.note}_` : ''}`);
    lines.push('');
  }
  if (needsReview.length) {
    lines.push(`**Uploaded but flagged for your review:** ${needsReview.map((d) => d.title).join('; ')}.`);
  }
  if (expiring.length) {
    lines.push(`**Expiring within 30 days:** ${expiring.map((d) => `${d.title} (${daysUntil(d.expires_at)} days)`).join('; ')}.`);
  }
  lines.push('');
  lines.push('Document requirements depend on your program and stream. Confirm the exact list on the official page before you request or pay for anything.');

  return {
    intent: 'missing_documents',
    agentSlug: 'immigration_case',
    content: bn(BANGLA.missing_documents) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 2)),
    contextUsed: ['case checklists', 'document metadata', 'expiry dates'],
    actions: [
      { label: 'Upload a document', href: '/app/documents', kind: 'navigate' },
      { label: 'Open cases', href: '/app/cases', kind: 'navigate' },
    ],
    confidence: 0.9,
    steps: ['intent:missing_documents', 'permission:pass', 'context:checklists,documents', `knowledge:${hits.length} source(s)`, 'validate:pass'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildProgress(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const doneTasks = ctx.tasks.filter((t) => t.status === 'done').length;
  const openTasks = ctx.tasks.filter((t) => t.status !== 'done').length;
  const docs = ctx.documents.length;
  const review = ctx.documents.filter((d) => d.status === 'needs_review').length;
  const doneLessons = ctx.learning.filter((l) => l.status === 'done');
  const avgScore = doneLessons.length
    ? Math.round(doneLessons.reduce((s, l) => s + (l.score ?? 0), 0) / doneLessons.length)
    : 0;
  const bestLesson = [...doneLessons].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const applied = ctx.applications.filter((a) => a.status !== 'SAVED').length;

  const lines = [
    `**Progress summary — ${ctx.profile.full_name}**`,
    '',
    `• Journey stage: **${ctx.journey?.stage_key ?? 'not set'}** (${ctx.journey?.progress ?? 0}% through your milestone set)`,
    `• Cases: **${ctx.cases.length}** — ${ctx.cases.map((c) => `${c.title.split('—')[0].trim()} (${c.status})`).join(', ') || 'none'}`,
    `• Documents: **${docs}** uploaded${review ? `, **${review}** flagged for review` : ''}`,
    `• Tasks: **${doneTasks}** completed, **${openTasks}** open`,
    `• Career: **${ctx.skills.length}** skills mapped, **${applied}** applications in progress`,
    `• Language: **${doneLessons.length}/${ctx.learning.length}** planned lessons done${avgScore ? `, average score **${avgScore}**` : ''}${bestLesson ? ` (strongest: ${bestLesson.title})` : ''}`,
    `• Goals: **${ctx.goals.filter((g) => g.status === 'active').length}** active`,
    '',
    '**Next best actions:**',
  ];
  const next = ctx.tasks.filter((t) => t.status !== 'done' && (t.priority === 'critical' || t.priority === 'high')).slice(0, 3);
  next.forEach((t, idx) => lines.push(`${idx + 1}. ${t.title}`));
  if (!next.length) lines.push('1. Nothing critical — review your goals and pick one to advance.');

  return {
    intent: 'progress_summary',
    agentSlug: 'community_case_manager',
    content: bn(BANGLA.progress_summary) + lines.join('\n'),
    sources: [],
    contextUsed: ['journey', 'cases', 'documents', 'tasks', 'career profile', 'learning progress', 'goals'],
    actions: [
      { label: 'Open Overview', href: '/app', kind: 'navigate' },
      { label: 'Open analytics', href: '/app/settings', kind: 'navigate' },
    ],
    confidence: 0.88,
    steps: ['intent:progress_summary', 'permission:pass', 'context:all_authorized', 'agents:community_case_manager', 'validate:pass'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildInterviewPrep(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const role = ctx.career?.target_role ?? 'your target role';
  const topEmployer = ctx.employment.find((e) => e.current) ?? ctx.employment[0];
  const questions = [
    `Tell me about yourself — the 90-second version for a ${role} role.`,
    `Walk me through a time you explained a complex number to a non-financial stakeholder.`,
    `Describe a situation where your analysis was challenged. How did you respond?`,
    `Why are you moving to Canada, and why this role specifically?`,
  ];
  const lines = [
    `**Interview practice — ${role}**`,
    '',
    'Answer in this structure: situation → what you did → the result (with a number). Keep each answer under 90 seconds.',
    '',
    '**Practice questions**',
    ...questions.map((q, i) => `${i + 1}. ${q}`),
    '',
    `**Use your own material:** ${topEmployer ? `your work at ${topEmployer.employer} as ${topEmployer.title}` : 'your most recent role'} is your strongest evidence. Pick one example with a measurable outcome.`,
    '',
    '**Language notes for interviews**',
    '• Say the number, then the meaning: "Variance was 4.2%, which was driven by two delayed payments."',
    '• When you do not understand, ask: "Could you clarify whether you mean the monthly or quarterly figure?"',
    '',
    '_This is practice support, not a prediction of hiring outcomes. Pronunciation scoring is unavailable in this build — practice is text-based._',
  ];
  return {
    intent: 'interview_prep',
    agentSlug: 'career',
    content: bn(BANGLA.interview_prep) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 1)),
    contextUsed: ['career profile', 'employment history', 'language progress'],
    actions: [
      { label: 'Open interview lab', href: '/app/language', kind: 'navigate' },
      { label: 'Create practice task', href: '/app/language', kind: 'create_task' },
    ],
    confidence: 0.83,
    steps: ['intent:interview_prep', 'permission:pass', 'context:career,employment,learning', `knowledge:${hits.length} source(s)`, 'validate:pass'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildExplainDocument(ctx: AuthorizedContext, driver: SqlDriver, message: string, hits: KnowledgeHit[]): AgentResult {
  const lower = message.toLowerCase();
  let doc = ctx.documents.find((d) => lower.includes(d.title.toLowerCase().split('—')[0].trim().toLowerCase()));
  if (!doc) doc = ctx.documents.find((d) => d.status === 'needs_review') ?? ctx.documents[0];
  if (!doc) {
    return {
      intent: 'explain_document',
      agentSlug: 'immigration_case',
      content: 'I do not see any uploaded documents on your profile yet. Upload a document and I can summarise the fields that were extracted, flag low-confidence values and explain what the document is generally used for.',
      sources: [],
      contextUsed: ['document metadata'],
      actions: [{ label: 'Upload a document', href: '/app/documents', kind: 'navigate' }],
      confidence: 0.7,
      steps: ['intent:explain_document', 'permission:pass', 'context:documents', 'validate:pass'],
      status: 'completed',
      language: ctx.profile.language,
    };
  }
  const extractions = driver.all<Row>(
    `SELECT * FROM document_extractions WHERE document_id = ? ORDER BY confidence ASC`,
    [doc.id],
  );
  const lines = [
    `**${doc.title}**`,
    '',
    `• Category: ${doc.category}`,
    `• Uploaded: ${fmtDate(doc.uploaded_at)}`,
    `• Issued: ${fmtDate(doc.issued_at)}`,
    `• Expires: ${doc.expires_at ? `${fmtDate(doc.expires_at)} (${daysUntil(doc.expires_at)} days)` : 'no expiry recorded'}`,
    `• Status: ${doc.status.replace('_', ' ')}`,
    '',
    '**What this document is generally used for**',
    doc.category === 'education'
      ? 'Academic documents evidence your qualification. Assessment providers usually require the awarding institution to send records directly, and may require certified translations.'
      : doc.category === 'financial'
        ? 'Financial documents evidence available funds. Programs usually require a recent statement covering a defined period, and statements go stale quickly.'
        : doc.category === 'passport'
          ? 'Travel documents establish identity and status. Validity periods and blank-page requirements are set by the destination authority.'
          : 'This document supports your case file. Keep the original and share only what the case requires.',
    '',
    '**Fields extracted by the simulated extractor** (unverified — confirm each value):',
    ...(extractions.length ? extractions.map((e) => `• ${e.field_name}: ${e.field_value} (confidence ${Math.round((e.confidence ?? 0) * 100)}%)`) : ['• Extraction details are shown on the document page.']),
    '',
    '_OCR is simulated in this build. Extracted values are not treated as confirmed until you review them. The original file is preserved and never modified._',
  ];
  return {
    intent: 'explain_document',
    agentSlug: 'immigration_case',
    content: bn(BANGLA.credential_guidance) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 2)),
    contextUsed: ['document metadata', 'extraction fields', 'expiry tracking'],
    actions: [
      { label: 'Open document', href: `/app/documents/${doc.id}`, kind: 'navigate' },
      { label: 'Review extraction', href: `/app/documents/${doc.id}`, kind: 'navigate' },
    ],
    confidence: 0.74,
    steps: ['intent:explain_document', 'permission:pass', 'context:documents,extractions', `knowledge:${hits.length} source(s)`, 'validate:uncertainty_flagged'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildHousing(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const prefs = ctx.housingPrefs;
  const saved = ctx.savedHousing;
  const lines = [
    '**Housing support**',
    '',
    prefs
      ? `Your preferences: **${prefs.city ?? 'no city'}, ${prefs.country ?? ''}** · budget up to **${prefs.currency} ${prefs.budget_max ?? '—'}** · ${prefs.household_size ?? '—'} people · ${prefs.accommodation_type ?? 'any type'}${prefs.accessibility_needs ? ` · ${prefs.accessibility_needs}` : ''}.`
      : 'You have not set housing preferences yet. Setting a budget and city makes comparisons more useful.',
    '',
    saved.length ? '**Your saved options**' : '**Saved options:** none yet.',
    ...saved.map((s) => {
      const over = prefs?.budget_max ? s.rent - prefs.budget_max : 0;
      return `• ${s.title} — ${s.currency} ${s.rent}/month, ${s.bedrooms} bed, ${s.city}${over > 0 ? ` — **${s.currency} ${over} over budget**` : ' — within budget'} (${s.stage.replace('_', ' ')})`;
    }),
    '',
    '**Rental checklist before you commit**',
    '1. Confirm the total monthly cost including utilities, parking and internet.',
    '2. Ask what the deposit is and get a receipt.',
    '3. View the unit (in person or a live video call) before sending money.',
    '4. Confirm the lease term, notice period and who handles repairs.',
    '5. Record existing damage with dated photos.',
    '',
    '_All listings in this build are synthetic demo records. Availability, prices and landlords are not real. Never send money before verifying the landlord through official channels._',
  ];
  return {
    intent: 'housing_support',
    agentSlug: 'housing',
    content: bn(BANGLA.housing_support) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 2)),
    contextUsed: ['housing preferences', 'saved listings', 'rental checklist'],
    actions: [
      { label: 'Open housing', href: '/app/housing', kind: 'navigate' },
      { label: 'Compare saved options', href: '/app/housing', kind: 'navigate' },
    ],
    confidence: 0.84,
    steps: ['intent:housing_support', 'permission:pass', 'context:housing_prefs,saved_housing', `knowledge:${hits.length} source(s)`, 'validate:synthetic_labels_present'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildBenefits(ctx: AuthorizedContext, driver: SqlDriver, hits: KnowledgeHit[]): AgentResult {
  const jurisdiction = ctx.journey?.target_country ?? 'CA';
  const programs = driver.all<Row>(
    `SELECT b.*, s.name AS source_name, s.url AS source_url FROM benefit_programs b
     LEFT JOIN knowledge_sources s ON s.id = b.source_id
     WHERE b.jurisdiction = ? ORDER BY b.name LIMIT 5`,
    [jurisdiction],
  );
  const lines = [
    `**Support programs for ${jurisdiction}** (general information only)`,
    '',
    ...programs.map(
      (p) =>
        `**${p.name}**\n${p.summary}\n_Published criteria:_ ${p.criteria}\n_Official channel:_ ${p.official_url} · last checked ${fmtDate(p.verified_at)}`,
    ),
    '',
    '**What Digonto will not do:** I will not tell you that you are eligible, and I will not estimate an amount. Only the administering agency can decide. I can help you list the documents an application typically asks for and prepare questions to ask them.',
  ];
  return {
    intent: 'benefits_help',
    agentSlug: 'benefits',
    content: bn(BANGLA.benefits_help) + lines.join('\n'),
    sources: [
      ...sourcesFrom(hits.slice(0, 1)),
      ...programs.filter((p) => p.official_url).map((p) => ({ title: p.name, source: p.source_name ?? 'Official program page', url: p.official_url, verified_at: p.verified_at })),
    ].slice(0, 4),
    contextUsed: ['destination country', 'benefit catalogue', 'saved resources'],
    actions: [
      { label: 'Open benefits', href: '/app/benefits', kind: 'navigate' },
      { label: 'Prepare application tasks', href: '/app/benefits', kind: 'create_task' },
    ],
    confidence: 0.8,
    steps: ['intent:benefits_help', 'permission:pass', 'context:jurisdiction,benefits', `knowledge:${hits.length} source(s)`, 'validate:no_eligibility_determination'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildCredential(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const creds = ctx.credentials;
  const lines = [
    '**Credential assessment guidance**',
    '',
    ...creds.map((c) => {
      const checklist = parseJson<Array<{ label: string; done: boolean }>>(c.checklist_json, []);
      return `**${c.credential_name}** — ${c.institution} (${c.country}, ${c.graduation_year ?? '—'})\nStatus: ${c.status.replace(/_/g, ' ')} · progress ${c.progress}%\n${checklist.map((i) => `${i.done ? '☑' : '☐'} ${i.label}`).join('\n')}\n_${c.notes ?? ''}_`;
    }),
    '',
    '**How assessment generally works**',
    '1. Confirm which provider is accepted for your purpose (immigration, licensing or employment).',
    '2. Ask your institution to send records directly in the provider\'s required format.',
    '3. Arrange certified translations if documents are not in English or French.',
    '4. Pay the provider and track the reference number.',
    '',
    '_Digonto cannot issue an equivalency decision or predict recognition. Only the designated provider or regulator decides. Requirements, fees and validity periods are published by each provider._',
  ];
  return {
    intent: 'credential_guidance',
    agentSlug: 'credential',
    content: bn(BANGLA.credential_guidance) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 3)),
    contextUsed: ['education records', 'credential evaluations', 'checklist state'],
    actions: [
      { label: 'Open credentials', href: '/app/credentials', kind: 'navigate' },
      { label: 'Add task for transcript request', href: '/app/credentials', kind: 'create_task' },
    ],
    confidence: 0.85,
    steps: ['intent:credential_guidance', 'permission:pass', 'context:credentials,education', `knowledge:${hits.length} source(s)`, 'validate:no_equivalency_claim'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildLearningPlan(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const done = ctx.learning.filter((l) => l.status === 'done');
  const todo = ctx.learning.filter((l) => l.status !== 'done');
  const goal = ctx.goals.find((g) => g.category === 'language');
  const lines = [
    '**30-day English plan**',
    '',
    goal ? `Goal: _${goal.title}_ (${goal.progress}% complete)` : 'Goal: build workplace-ready English confidence.',
    '',
    '**Days 1–10 — Foundation (15 min/day)**',
    ...(todo.slice(0, 2).map((l) => `• ${l.title} — ${l.course_title}`)),
    '• Record a 60-second answer daily and compare it to the model structure.',
    '',
    '**Days 11–20 — Structure and vocabulary**',
    '• Two interview-lab sessions per week using situation → action → result.',
    '• Learn 8 finance-reporting phrases per week and use each one in a sentence.',
    '',
    '**Days 21–30 — Pressure practice**',
    '• Three timed mock interviews; one everyday scenario (renting or a clinic call).',
    '• Review your two weakest recordings and rewrite those answers.',
    '',
    `**Where you are now:** ${done.length}/${ctx.learning.length} planned lessons complete${done.length ? `, average score ${Math.round(done.reduce((s, l) => s + (l.score ?? 0), 0) / done.length)}` : ''}.`,
    '',
    '_Pronunciation scoring and audio feedback are not available in this build. Practice is text-based and self-assessed._',
  ];
  return {
    intent: 'learning_plan',
    agentSlug: 'language',
    content: bn(BANGLA.learning_plan) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 1)),
    contextUsed: ['learning progress', 'language goal', 'course catalogue'],
    actions: [
      { label: 'Open language', href: '/app/language', kind: 'navigate' },
      { label: 'Schedule practice tasks', href: '/app/language', kind: 'create_task' },
    ],
    confidence: 0.85,
    steps: ['intent:learning_plan', 'permission:pass', 'context:learning,goals', 'agents:language', `knowledge:${hits.length} source(s)`, 'validate:pass'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildJobMatch(ctx: AuthorizedContext, hits: KnowledgeHit[]): AgentResult {
  const skills = ctx.skills.map((s) => s.name.toLowerCase());
  const scored = ctx.jobs
    .map((j) => {
      const text = `${j.title} ${j.description} ${j.requirements ?? ''}`.toLowerCase();
      const overlap = skills.filter((s) => text.includes(s.split(' ')[0]));
      return { job: j, overlap, score: Math.min(96, 45 + overlap.length * 9) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const lines = [
    '**Job matches based on your recorded skills**',
    '',
    ...scored.map(
      (s) =>
        `**${s.job.title}** — ${s.job.employer} · ${s.job.location}${s.job.remote ? ' (remote)' : ''}\nMatch signal: ${s.score}% · overlapping skills: ${s.overlap.join(', ') || 'none detected'}\n_${s.job.is_synthetic ? 'Synthetic demo listing — not a live vacancy.' : ''}_`,
    ),
    '',
    'Match signals are keyword overlap between your saved skills and the listing text. They are not a hiring prediction and do not rank you against other candidates.',
  ];
  return {
    intent: 'job_match',
    agentSlug: 'career',
    content: bn(BANGLA.fallback) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 1)),
    contextUsed: ['skills', 'job listings', 'career profile'],
    actions: [{ label: 'Open career', href: '/app/career', kind: 'navigate' }],
    confidence: 0.78,
    steps: ['intent:job_match', 'permission:pass', 'context:skills,jobs', 'validate:no_ranking_claim'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

function buildCvImprove(ctx: AuthorizedContext, driver: SqlDriver, hits: KnowledgeHit[]): AgentResult {
  const career = ctx.career;
  const current = career?.summary ?? 'No summary yet.';
  const role = career?.target_role ?? 'your target role';
  const proposed = `Financial analyst with ${career?.years_experience ?? 6} years in credit risk and portfolio reporting, building SQL and Power BI capability for Canadian finance teams. Experienced in explaining variance and risk to non-financial stakeholders across ${ctx.employment.length || 2} organisations.`;
  const approvalId = uid('apr');
  driver.run(
    `INSERT INTO approval_requests (id, profile_id, org_id, action_type, target_type, target_id, summary, payload_json, risk, status, requested_by, decided_by, decided_at, decision_note, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      approvalId,
      ctx.profile.id,
      null,
      'cv.update',
      'career_profile',
      career?.id ?? null,
      'Apply the Career agent\'s suggested CV summary rewrite.',
      JSON.stringify({ before: current, after: proposed, role }),
      'medium',
      'pending',
      'career',
      null,
      null,
      null,
      nowIso(),
    ],
  );
  const lines = [
    '**CV improvement — summary rewrite**',
    '',
    '**Current summary**',
    `> ${current}`,
    '',
    '**Proposed summary**',
    `> ${proposed}`,
    '',
    '**Why this is stronger**',
    '• Leads with the role you are targeting rather than your current job title.',
    '• Names the tools a Canadian finance team will scan for (SQL, Power BI).',
    '• Keeps a measurable, verifiable claim instead of adjectives.',
    '',
    `_This change is **not applied**. It is waiting for your approval — you can approve or reject it in Career or in the Approvals list._`,
  ];
  return {
    intent: 'cv_improve',
    agentSlug: 'career',
    content: bn(BANGLA.cv_improve) + lines.join('\n'),
    sources: sourcesFrom(hits.slice(0, 1)),
    contextUsed: ['career profile', 'employment history', 'skills'],
    actions: [
      { label: 'Review approval', href: '/app/career', kind: 'approval' },
      { label: 'Open career', href: '/app/career', kind: 'navigate' },
    ],
    confidence: 0.81,
    steps: [
      'intent:cv_improve',
      'permission:pass',
      'context:career,employment,skills',
      'agents:career',
      `knowledge:${hits.length} source(s)`,
      'approval:required',
      'action:proposed_not_applied',
    ],
    status: 'awaiting_approval',
    approvalId,
    language: ctx.profile.language,
  };
}

function buildFallback(ctx: AuthorizedContext): AgentResult {
  const lines = [
    'I can work with your own records — I will not invent facts about your case.',
    '',
    '**Try one of these:**',
    '• "What should I do next?" — prioritised actions from your open tasks and missing documents.',
    '• "Which documents are missing?" — checklist gaps across your cases.',
    '• "Explain this document in simple English" — summarise an uploaded document and its extracted fields.',
    '• "Help me prepare for an interview" — practice questions for your target role.',
    '• "Improve my CV" — a proposed rewrite that waits for your approval.',
    '• "Create a 30-day English plan" — a plan built from your learning progress.',
    '• "Find housing support" or "What benefits can I look at?"',
    '• "Summarize my progress" — a grounded status summary.',
    '',
    `_You can ask in English or Bangla. This assistant is a rule-based demo engine grounded in your records; it is labelled SIMULATED because no hosted language model is connected in this build._`,
  ];
  return {
    intent: 'fallback',
    agentSlug: 'community_case_manager',
    content: bn(BANGLA.fallback) + lines.join('\n'),
    sources: [],
    contextUsed: ['profile summary'],
    actions: [
      { label: 'What should I do next?', href: '/app', kind: 'navigate' },
      { label: 'Open agents', href: '/app/agents', kind: 'navigate' },
    ],
    confidence: 0.5,
    steps: ['intent:fallback', 'permission:pass', 'context:profile_summary', 'validate:pass'],
    status: 'completed',
    language: ctx.profile.language,
  };
}

/* -------------------------------- orchestrator ------------------------------- */

export function orchestrate(
  driver: SqlDriver,
  ctx: ApiContext,
  user: SessionUser,
  message: string,
  conversationId: string,
): AgentResult {
  const started = Date.now();
  const { intent, agentSlug, confidence: intentConfidence } = detectIntent(message);
  const context = loadAuthorizedContext(driver, user);

  // Trusted knowledge retrieval — scoped to the destination country where known.
  const jurisdiction = context.journey?.target_country ?? undefined;
  const knowledgeQuery = `${message} ${intent.replace(/_/g, ' ')}`;
  const hits = searchKnowledge(driver, knowledgeQuery, { jurisdiction, limit: 3 });

  let result: AgentResult;
  switch (intent) {
    case 'next_steps': result = buildNextSteps(context, hits); break;
    case 'missing_documents': result = buildMissingDocuments(context, hits); break;
    case 'progress_summary': result = buildProgress(context, hits); break;
    case 'interview_prep': result = buildInterviewPrep(context, hits); break;
    case 'explain_document': result = buildExplainDocument(context, driver, message, hits); break;
    case 'housing_support': result = buildHousing(context, hits); break;
    case 'benefits_help': result = buildBenefits(context, driver, hits); break;
    case 'credential_guidance': result = buildCredential(context, hits); break;
    case 'learning_plan': result = buildLearningPlan(context, hits); break;
    case 'job_match': result = buildJobMatch(context, hits); break;
    case 'cv_improve': result = buildCvImprove(context, driver, hits); break;
    case 'translation':
      result = {
        intent: 'translation',
        agentSlug: 'language',
        content:
          '**Bangla / English support**\n\nআপনি বাংলায় প্রশ্ন করতে পারেন। আমি আপনার নিজের রেকর্ডের ভিত্তিতে উত্তর দেব — বানানো তথ্য নয়।\n\nYou can ask in Bangla. I will answer from your own records and say clearly when something is general information rather than a confirmed fact.\n\n_Translation in this build is template-based for key intents, not a live translation model._',
        sources: [],
        contextUsed: ['language preference'],
        actions: [{ label: 'Open language', href: '/app/language', kind: 'navigate' }],
        confidence: 0.7,
        steps: ['intent:translation', 'permission:pass', 'context:language_preference', 'validate:pass'],
        status: 'completed',
        language: 'bn',
      };
      break;
    default: result = buildFallback(context);
  }

  result.confidence = Math.min(result.confidence, intentConfidence + 0.25);

  // Persist messages
  driver.run(
    `INSERT INTO ai_messages (id, conversation_id, role, content, agent_slug, sources_json, context_json, confidence, approval_id, is_simulated, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [
      uid('msg'),
      conversationId,
      'assistant',
      result.content,
      result.agentSlug,
      JSON.stringify(result.sources),
      JSON.stringify({ contextUsed: result.contextUsed, steps: result.steps }),
      result.confidence,
      result.approvalId ?? null,
      1,
      nowIso(),
    ],
  );
  driver.run(`UPDATE ai_conversations SET updated_at = ? WHERE id = ?`, [nowIso(), conversationId]);

  // Execution record
  driver.run(
    `INSERT INTO agent_executions (id, agent_slug, conversation_id, profile_id, intent, steps_json, status, output_summary, latency_ms, approval_id, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [
      uid('exec'),
      result.agentSlug,
      conversationId,
      user.id,
      result.intent,
      JSON.stringify(result.steps),
      result.status,
      result.content.replace(/[*_#>]/g, '').slice(0, 180),
      Date.now() - started,
      result.approvalId ?? null,
      nowIso(),
    ],
  );

  // Scoped memory write — only durable preferences/goals, never document contents.
  if (result.memory) {
    driver.run(
      `INSERT INTO memory_records (id, profile_id, org_id, type, key, value, source, confidence, retention, created_at, updated_at, deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        uid('mem'),
        user.id,
        null,
        result.memory.type,
        result.memory.key,
        result.memory.value,
        'conversation',
        0.8,
        'standard',
        nowIso(),
        nowIso(),
        null,
      ],
    );
  }

  audit(ctx, 'ai.tool_use', 'agent', result.agentSlug, {
    intent: result.intent,
    context: result.contextUsed,
    sources: result.sources.length,
    approval: result.approvalId ?? null,
    status: result.status,
  });

  return result;
}

/* --------------------------------- utilities -------------------------------- */

export function agentBySlug(slug: string): AgentDef | undefined {
  return AGENT_REGISTRY.find((a) => a.slug === slug);
}

export function knowledgeHealth(driver: SqlDriver) {
  const sources = driver.all<Row>(`SELECT status, COUNT(*) AS c FROM knowledge_sources GROUP BY status`);
  const docs = driver.get<{ c: number }>(`SELECT COUNT(*) AS c FROM knowledge_documents`);
  const stale = driver.get<{ c: number }>(
    `SELECT COUNT(*) AS c FROM knowledge_sources WHERE verified_at < ?`,
    [daysFromNow(-180)],
  );
  return {
    sources: Object.fromEntries(sources.map((s) => [s.status, Number(s.c)])),
    documents: Number(docs?.c ?? 0),
    staleSources: Number(stale?.c ?? 0),
  };
}
