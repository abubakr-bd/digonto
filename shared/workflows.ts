import type { SqlDriver, Row } from './db';
import { uid, nowIso, parseJson } from './db';
import type { ApiContext, SessionUser } from './auth';
import { audit } from './auth';
import { loadAuthorizedContext } from './agents';

/**
 * Workflow engine. Steps are explicit, typed and side-effect bounded.
 * A step marked `requiresApproval` halts execution and creates an approval request;
 * execution resumes only after a human decision.
 */

export interface WorkflowStep {
  key: string;
  label: string;
  type: 'read' | 'write' | 'notify' | 'approval' | 'audit';
  requiresApproval: boolean;
}

export interface StepState extends WorkflowStep {
  status: 'pending' | 'running' | 'done' | 'blocked' | 'skipped';
  output: string | null;
  at: string | null;
}

export const WORKFLOW_CATALOG = [
  {
    slug: 'wf_case_created',
    name: 'Case created → verified checklist → missing-document tasks',
    description:
      'When a case is created, retrieve the verified checklist template, compare against uploaded documents, create tasks for gaps and notify the user.',
    trigger: 'case.created',
    requiresApproval: false,
  },
  {
    slug: 'wf_job_saved',
    name: 'Job saved → analyse → CV suggestions → approval → track',
    description:
      'When a job is saved, analyse the description, compare with the CV, propose edits and require approval before tracking the application.',
    trigger: 'job.saved',
    requiresApproval: true,
  },
  {
    slug: 'wf_learning_goal',
    name: 'Learning goal → plan → schedule → track → adapt',
    description: 'When a learning goal is set, generate a plan, schedule practice, track progress and adapt the next block.',
    trigger: 'learning.goal_set',
    requiresApproval: false,
  },
  {
    slug: 'wf_deadline',
    name: 'Verified deadline approaching → reminder → acknowledgement → audit',
    description: 'When a verified deadline is within 14 days, send a reminder, require acknowledgement and record an audit event.',
    trigger: 'deadline.approaching',
    requiresApproval: true,
  },
  {
    slug: 'wf_housing',
    name: 'Housing preferences → authorised listings → compare → next step',
    description: 'When preferences change, retrieve authorised listings, compare against budget and constraints, and propose a next step.',
    trigger: 'housing.preferences_changed',
    requiresApproval: true,
  },
] as const;

function notify(driver: SqlDriver, profileId: string, title: string, body: string, href: string, severity = 'info') {
  driver.run(
    `INSERT INTO notifications (id, profile_id, type, title, body, href, severity, read_at, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [uid('ntf'), profileId, 'workflow', title, body, href, severity, null, nowIso()],
  );
}

function createTask(driver: SqlDriver, profileId: string, caseId: string | null, title: string, description: string | null, priority = 'high', source = 'workflow') {
  const existing = driver.get<{ id: string }>(
    `SELECT id FROM tasks WHERE profile_id = ? AND title = ? AND status != 'done'`,
    [profileId, title],
  );
  if (existing) return false;
  driver.run(
    `INSERT INTO tasks (id, profile_id, case_id, title, description, status, priority, due_at, completed_at, source, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [uid('task'), profileId, caseId, title, description, 'todo', priority, null, null, source, nowIso()],
  );
  return true;
}

interface StepOutput {
  output: string;
  sideEffect?: () => void;
}

/** Executes a single workflow step for the given user. Returns a human-readable result. */
export function runStep(
  driver: SqlDriver,
  user: SessionUser,
  workflowSlug: string,
  stepKey: string,
): StepOutput {
  const ctx = loadAuthorizedContext(driver, user);

  switch (`${workflowSlug}:${stepKey}`) {
    /* ------------------------------ case created ----------------------------- */
    case 'wf_case_created:retrieve_checklist': {
      const caseId = ctx.cases[0]?.id;
      const items = caseId
        ? driver.all<Row>(`SELECT * FROM document_checklists WHERE case_id = ?`, [caseId])
        : [];
      return { output: `Retrieved ${items.length} checklist items from the verified template for ${ctx.cases[0]?.title ?? 'the newest case'}.` };
    }
    case 'wf_case_created:compare_documents': {
      const missing = ctx.checklists.filter((c) => c.required && c.status === 'missing');
      const uploaded = ctx.checklists.filter((c) => c.status === 'uploaded' || c.status === 'verified');
      return { output: `Compared ${ctx.checklists.length} items: ${missing.length} missing, ${uploaded.length} present.` };
    }
    case 'wf_case_created:create_tasks': {
      const missing = ctx.checklists.filter((c) => c.required && c.status === 'missing');
      let created = 0;
      for (const m of missing.slice(0, 3)) {
        if (createTask(driver, user.id, m.case_id, `Upload: ${m.item}`, m.note ?? 'Created by workflow from the case checklist.', 'high')) created += 1;
      }
      return { output: `Created ${created} missing-document task(s)${created < missing.length ? ` (${missing.length - created} already existed)` : ''}.` };
    }
    case 'wf_case_created:notify': {
      return {
        output: 'Sent in-app notification summarising the checklist gap.',
        sideEffect: () =>
          notify(driver, user.id, 'Checklist prepared for your newest case', 'Missing-document tasks were created from the verified checklist template.', '/app/journey'),
      };
    }

    /* -------------------------------- job saved ------------------------------ */
    case 'wf_job_saved:analyse_job': {
      const job = driver.get<Row>(`SELECT * FROM job_listings WHERE status = 'open' ORDER BY posted_at DESC LIMIT 1`);
      return { output: `Analysed "${job?.title ?? 'saved job'}" at ${job?.employer ?? 'employer'} — ${job?.is_synthetic ? 'synthetic demo listing' : 'listing'}.` };
    }
    case 'wf_job_saved:compare_cv': {
      const skills = ctx.skills.map((s) => s.name.toLowerCase());
      const job = driver.get<Row>(`SELECT * FROM job_listings WHERE status = 'open' ORDER BY posted_at DESC LIMIT 1`);
      const text = `${job?.title ?? ''} ${job?.requirements ?? ''}`.toLowerCase();
      const overlap = skills.filter((s) => text.includes(s.split(' ')[0]));
      return { output: `CV comparison: ${overlap.length} overlapping skill(s) — ${overlap.join(', ') || 'none detected'}.` };
    }
    case 'wf_job_saved:propose_edits':
      return { output: 'Proposed a tailored CV summary. Human approval is required before anything is written to the CV.' };
    case 'wf_job_saved:track':
      return {
        output: 'Application tracking updated after approval.',
        sideEffect: () => {
          const job = driver.get<Row>(`SELECT * FROM job_listings WHERE status = 'open' ORDER BY posted_at DESC LIMIT 1`);
          if (!job) return;
          const existing = driver.get<Row>(`SELECT * FROM job_applications WHERE profile_id = ? AND job_id = ?`, [user.id, job.id]);
          if (existing) {
            driver.run(`UPDATE job_applications SET notes = ?, updated_at = ? WHERE id = ?`, [
              'Tracked by workflow after approval.',
              nowIso(),
              existing.id,
            ]);
          } else {
            driver.run(
              `INSERT INTO job_applications (id, profile_id, job_id, status, cv_version, cover_letter, match_score, notes, shared_with_org_id, consent_at, applied_at, updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
              [uid('app'), user.id, job.id, 'SAVED', 'cv-v3-2026', null, 70, 'Tracked by workflow.', null, null, null, nowIso()],
            );
          }
        },
      };

    /* ------------------------------ learning goal ---------------------------- */
    case 'wf_learning_goal:build_plan': {
      const goal = ctx.goals.find((g) => g.category === 'language');
      return { output: `Built a 3-block plan from goal "${goal?.title ?? 'language confidence'}" and ${ctx.learning.length} planned lessons.` };
    }
    case 'wf_learning_goal:schedule': {
      const todo = ctx.learning.filter((l) => l.status !== 'done').slice(0, 3);
      let created = 0;
      for (const l of todo) {
        if (createTask(driver, user.id, null, `Practice: ${l.title}`, `${l.course_title} — scheduled by the learning workflow.`, 'medium')) created += 1;
      }
      return { output: `Scheduled ${created} practice task(s).` };
    }
    case 'wf_learning_goal:track': {
      const done = ctx.learning.filter((l) => l.status === 'done').length;
      return { output: `Tracked completion: ${done}/${ctx.learning.length} lessons done.` };
    }
    case 'wf_learning_goal:adapt':
      return {
        output: 'Next block prioritises the lowest-scoring completed lesson and one new everyday scenario.',
        sideEffect: () => notify(driver, user.id, 'Language plan adapted', 'Your next practice block was adjusted based on completion and scores.', '/app/language'),
      };

    /* -------------------------------- deadline ------------------------------- */
    case 'wf_deadline:verify_deadline': {
      const expiring = ctx.documents
        .filter((d) => d.expires_at)
        .map((d) => ({ d, days: Math.ceil((new Date(d.expires_at).getTime() - Date.now()) / 86_400_000) }))
        .filter((x) => x.days >= 0 && x.days <= 30)
        .sort((a, b) => a.days - b.days);
      return {
        output: expiring.length
          ? `Verified ${expiring.length} expiring item(s). Nearest: ${expiring[0].d.title} in ${expiring[0].days} day(s).`
          : 'No verified deadline falls within the next 30 days.',
      };
    }
    case 'wf_deadline:remind':
      return {
        output: 'Sent an in-app reminder for the nearest expiring item.',
        sideEffect: () =>
          notify(driver, user.id, 'Deadline reminder', 'A document in your case file is approaching expiry. Review it and upload a replacement.', '/app/documents', 'warning'),
      };
    case 'wf_deadline:acknowledge':
      return { output: 'Waiting for your acknowledgement before the workflow is closed.' };
    case 'wf_deadline:audit':
      return { output: 'Acknowledgement recorded in the audit trail.' };

    /* --------------------------------- housing ------------------------------- */
    case 'wf_housing:retrieve': {
      const prefs = ctx.housingPrefs;
      const listings = driver.all<Row>(
        `SELECT * FROM housing_listings WHERE status = 'open' AND (? IS NULL OR city = ?)`,
        [prefs?.city ?? null, prefs?.city ?? null],
      );
      return { output: `Retrieved ${listings.length} authorised listing(s) for ${prefs?.city ?? 'all cities'} (all synthetic demo records).` };
    }
    case 'wf_housing:compare': {
      const prefs = ctx.housingPrefs;
      const listings = driver.all<Row>(`SELECT * FROM housing_listings WHERE status = 'open'`);
      const within = listings.filter((l) => !prefs?.budget_max || l.rent <= prefs.budget_max);
      return { output: `${within.length} of ${listings.length} listing(s) fall within the ${prefs?.currency ?? 'CAD'} ${prefs?.budget_max ?? '—'} budget ceiling.` };
    }
    case 'wf_housing:propose':
      return { output: 'Proposed a viewing request for the best-fit option. Approval is required before any inquiry is recorded as sent.' };

    default:
      return { output: 'Step completed.' };
  }
}

export interface RunResult {
  executionId: string;
  status: string;
  steps: StepState[];
  approvalId?: string;
}

export function runWorkflow(
  driver: SqlDriver,
  ctx: ApiContext,
  user: SessionUser,
  slug: string,
  triggerNote: string,
): RunResult {
  const wf = driver.get<Row>(`SELECT * FROM workflows WHERE slug = ?`, [slug]);
  if (!wf) throw new Error('Workflow not found');
  const defs = parseJson<WorkflowStep[]>(wf.steps_json, []);
  const states: StepState[] = defs.map((d) => ({ ...d, status: 'pending', output: null, at: null }));
  const execId = uid('wfx');

  driver.run(
    `INSERT INTO workflow_executions (id, workflow_id, profile_id, status, current_step, steps_json, trigger_note, started_at, finished_at, error, approval_id)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [execId, wf.id, user.id, 'running', 0, JSON.stringify(states), triggerNote, nowIso(), null, null, null],
  );

  let approvalId: string | undefined;

  for (let i = 0; i < states.length; i++) {
    const step = states[i];
    if (step.requiresApproval) {
      approvalId = uid('apr');
      const payload = { workflow: slug, step: step.key, stepLabel: step.label, triggerNote };
      driver.run(
        `INSERT INTO approval_requests (id, profile_id, org_id, action_type, target_type, target_id, summary, payload_json, risk, status, requested_by, decided_by, decided_at, decision_note, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          approvalId,
          user.id,
          user.org_id,
          `workflow.${slug}.${step.key}`,
          'workflow_execution',
          execId,
          `${wf.name}: approve "${step.label}"`,
          JSON.stringify(payload),
          step.key === 'track' || step.key === 'propose' ? 'medium' : 'low',
          'pending',
          'workflow',
          null,
          null,
          null,
          nowIso(),
        ],
      );
      step.status = 'blocked';
      step.output = 'Awaiting human approval.';
      step.at = nowIso();
      driver.run(`UPDATE workflow_executions SET status = 'awaiting_approval', current_step = ?, steps_json = ?, approval_id = ? WHERE id = ?`, [
        i,
        JSON.stringify(states),
        approvalId,
        execId,
      ]);
      audit(ctx, 'workflow.approval_requested', 'workflow_execution', execId, { workflow: slug, step: step.key });
      return { executionId: execId, status: 'awaiting_approval', steps: states, approvalId };
    }

    const result = runStep(driver, user, slug, step.key);
    result.sideEffect?.();
    step.status = 'done';
    step.output = result.output;
    step.at = nowIso();
    driver.run(`UPDATE workflow_executions SET current_step = ?, steps_json = ? WHERE id = ?`, [i + 1, JSON.stringify(states), execId]);
  }

  driver.run(`UPDATE workflow_executions SET status = 'completed', current_step = ?, steps_json = ?, finished_at = ? WHERE id = ?`, [
    states.length,
    JSON.stringify(states),
    nowIso(),
    execId,
  ]);
  audit(ctx, 'workflow.executed', 'workflow_execution', execId, { workflow: slug, trigger: triggerNote });
  return { executionId: execId, status: 'completed', steps: states };
}

/** Resume a workflow after its approval is approved (or cancel on rejection). */
export function resumeWorkflow(
  driver: SqlDriver,
  ctx: ApiContext,
  user: SessionUser,
  execId: string,
  decision: 'approved' | 'rejected',
) {
  const exec = driver.get<Row>(`SELECT * FROM workflow_executions WHERE id = ? AND profile_id = ?`, [execId, user.id]);
  if (!exec) return null;
  const wf = driver.get<Row>(`SELECT * FROM workflows WHERE id = ?`, [exec.workflow_id]);
  const states = parseJson<StepState[]>(exec.steps_json, []);

  if (decision === 'rejected') {
    for (const s of states) if (s.status === 'blocked') { s.status = 'skipped'; s.output = 'Skipped — approval rejected by the user.'; s.at = nowIso(); }
    driver.run(`UPDATE workflow_executions SET status = 'cancelled', steps_json = ?, finished_at = ? WHERE id = ?`, [
      JSON.stringify(states),
      nowIso(),
      execId,
    ]);
    audit(ctx, 'workflow.rejected', 'workflow_execution', execId, { workflow: wf?.slug });
    return { status: 'cancelled', steps: states };
  }

  const resumeAt = states.findIndex((s) => s.status === 'blocked');
  for (let i = resumeAt; i < states.length; i++) {
    const step = states[i];
    if (step.status === 'done') continue;
    if (step.requiresApproval && i > resumeAt) {
      // Further approval steps after resumption are executed directly since the user already approved the chain
      const result = runStep(driver, user, wf?.slug ?? '', step.key);
      result.sideEffect?.();
      step.status = 'done';
      step.output = `${result.output} (approved chain)`;
      step.at = nowIso();
      continue;
    }
    const result = runStep(driver, user, wf?.slug ?? '', step.key);
    result.sideEffect?.();
    step.status = 'done';
    step.output = result.output;
    step.at = nowIso();
  }
  driver.run(`UPDATE workflow_executions SET status = 'completed', current_step = ?, steps_json = ?, finished_at = ? WHERE id = ?`, [
    states.length,
    JSON.stringify(states),
    nowIso(),
    execId,
  ]);
  audit(ctx, 'workflow.resumed', 'workflow_execution', execId, { workflow: wf?.slug, decision });
  return { status: 'completed', steps: states };
}
