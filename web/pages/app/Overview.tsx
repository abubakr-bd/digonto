import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, ArrowUpRight, Briefcase, CalendarClock, CheckCircle2, Circle, Clock,
  FileWarning, FolderOpen, Plus, Sparkles, Target, TrendingUp, Languages, FileText, ChevronRight,
} from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, KpiTile, Progress, Modal, Field, Input, Select, useToast, Textarea } from '../../components/ui';
import { applicationStatusTone, caseStatusTone, cn, daysUntil, formatDate, priorityTone, relativeTime, titleCase } from '../../lib/format';
import { useSession } from '../../lib/session';

export default function Overview() {
  const { user, me } = useSession();
  const navigate = useNavigate();
  const { push } = useToast();
  const overview = useApiQuery<any>(['overview'], '/overview');
  const [taskOpen, setTaskOpen] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', priority: 'medium', dueAt: '' });

  const completeTask = useApiMutation('PATCH', (v: any) => `/tasks/${v.id}`, [['overview'], ['tasks']]);
  const createTask = useApiMutation('POST', () => '/tasks', [['overview'], ['tasks']]);

  if (overview.isLoading) return <Page><LoadingPane /></Page>;
  if (overview.error) return <Page><ErrorPane error={overview.error} onRetry={() => overview.refetch()} /></Page>;
  const d = overview.data;
  if (!d) return null;

  const stage = d.journey?.stage_key;
  const stageName = stage;
  const avgReadiness = d.cases.length
    ? Math.round(d.cases.reduce((s: number, c: any) => s + (c.readiness ?? 0), 0) / d.cases.length)
    : 0;
  const langPct = d.stats.lessonsTotal ? Math.round((d.stats.lessonsDone / d.stats.lessonsTotal) * 100) : 0;
  const nextTasks = d.tasks.slice(0, 5);

  return (
    <Page>
      <PageHeader
        eyebrow="Workspace · Overview"
        title={`Good to see you, ${user?.fullName?.split(' ')[0] ?? 'there'}.`}
        description="One connected view of your journey: what is due, what is missing, and what to do next."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setTaskOpen(true)}>
              New task
            </Button>
            <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('What should I do next?', true)}>
              Ask Digonto
            </Button>
          </>
        }
      />

      {d.pendingApprovals > 0 ? (
        <div className="mb-4">
          <InfoNote
            tone="warn"
            icon={<Clock className="h-3.5 w-3.5" />}
            title={`${d.pendingApprovals} action${d.pendingApprovals > 1 ? 's' : ''} waiting for your approval`}
          >
            Agents and workflows cannot send, submit or change anything irreversible without you.{' '}
            <Link to="/app/approvals" className="font-medium underline decoration-warn/40 underline-offset-2">
              Review approvals
            </Link>
          </InfoNote>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiTile
          label="Open tasks"
          value={d.stats.openTasks}
          sub={`${d.stats.completedTasks} completed`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="accent"
          onClick={() => navigate('/app/journey')}
        />
        <KpiTile
          label="Document attention"
          value={d.stats.missingDocuments + d.stats.documentsNeedingReview}
          sub={`${d.stats.missingDocuments} missing · ${d.stats.documentsNeedingReview} to review`}
          icon={<FileWarning className="h-4 w-4" />}
          tone={d.stats.missingDocuments + d.stats.documentsNeedingReview > 0 ? 'warn' : 'success'}
          onClick={() => navigate('/app/documents')}
        />
        <KpiTile
          label="Case readiness"
          value={`${avgReadiness}%`}
          sub={`${d.stats.activeCases} active case${d.stats.activeCases === 1 ? '' : 's'}`}
          icon={<FolderOpen className="h-4 w-4" />}
          tone="info"
          onClick={() => navigate('/app/cases')}
        />
        <KpiTile
          label="Language plan"
          value={`${langPct}%`}
          sub={`${d.stats.lessonsDone}/${d.stats.lessonsTotal} lessons done`}
          icon={<Languages className="h-4 w-4" />}
          tone="success"
          onClick={() => navigate('/app/language')}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Next actions"
              subtitle="Ranked by priority and due date from your task list."
              icon={<Target className="h-4 w-4" />}
              action={
                <Link to="/app/journey" className="text-2xs text-accent hover:underline">
                  All tasks
                </Link>
              }
            />
            <ul className="divide-y divide-line/50">
              {nextTasks.length === 0 ? (
                <li className="p-4">
                  <EmptyState title="No open tasks" description="Your task list is clear. Review your goals or ask Digonto for the next best action." />
                </li>
              ) : (
                nextTasks.map((t: any) => {
                  const due = daysUntil(t.due_at);
                  return (
                    <li key={t.id} className="group flex items-start gap-2.5 px-4 py-2.5">
                      <button
                        onClick={() =>
                          completeTask.mutate(
                            { id: t.id, status: 'done' },
                            { onSuccess: () => push({ title: 'Task completed', tone: 'success' }) },
                          )
                        }
                        className="mt-0.5 text-ink-faint transition-colors hover:text-ok"
                        aria-label={`Mark "${t.title}" complete`}
                      >
                        <Circle className="h-4 w-4" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[0.8125rem] font-medium text-ink">{t.title}</p>
                          <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
                          {t.case_id ? (
                            <button onClick={() => navigate(`/app/cases/${t.case_id}`)} className="text-2xs text-accent hover:underline">
                              case
                            </button>
                          ) : null}
                        </div>
                        {t.description ? <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{t.description}</p> : null}
                      </div>
                      <span
                        className={cn(
                          'mt-0.5 shrink-0 text-2xs',
                          due === null ? 'text-ink-faint' : due < 0 ? 'font-medium text-danger' : due <= 7 ? 'text-warn' : 'text-ink-faint',
                        )}
                      >
                        {due === null ? '—' : due < 0 ? `${Math.abs(due)}d overdue` : `${due}d`}
                      </span>
                    </li>
                  );
                })
              )}
            </ul>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader title="Missing documents" subtitle="Required items still absent from your case files." icon={<FileWarning className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.attention.missing.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-ink-muted">Nothing missing. Well done.</li>
                ) : (
                  d.attention.missing.map((m: any) => (
                    <li key={m.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                      <span className="text-xs leading-relaxed text-ink-dim">{m.item}</span>
                      <Link to={`/app/cases/${m.caseId}`} className="mt-0.5 shrink-0 text-ink-faint hover:text-accent" aria-label="Open case">
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </li>
                  ))
                )}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Expiry watch" subtitle="Documents and deadlines inside 30 days." icon={<CalendarClock className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.attention.expiring.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-ink-muted">No expiries in the next 30 days.</li>
                ) : (
                  d.attention.expiring.map((e: any) => (
                    <li key={e.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                      <span className="min-w-0 text-xs leading-relaxed text-ink-dim">
                        <span className="block truncate">{e.title}</span>
                        <span className="text-2xs text-ink-faint">{formatDate(e.expiresAt)}</span>
                      </span>
                      <Badge tone={e.days < 0 ? 'danger' : e.days <= 7 ? 'warn' : 'neutral'}>
                        {e.days < 0 ? 'expired' : `${e.days}d`}
                      </Badge>
                    </li>
                  ))
                )}
              </ul>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Active cases"
              subtitle="Readiness is calculated from required checklist items."
              icon={<FolderOpen className="h-4 w-4" />}
              action={
                <Link to="/app/cases" className="text-2xs text-accent hover:underline">
                  Open cases
                </Link>
              }
            />
            <div className="divide-y divide-line/50">
              {d.cases.length === 0 ? (
                <div className="p-4">
                  <EmptyState title="No cases yet" description="Create a case to start a checklist, timeline and reminders." />
                </div>
              ) : (
                d.cases.map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => navigate(`/app/cases/${c.id}`)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-navy-800/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[0.8125rem] font-medium text-ink">{c.title}</p>
                        <Badge tone={caseStatusTone(c.status)}>{titleCase(c.status)}</Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <Progress value={c.readiness} className="w-28" tone={c.readiness > 70 ? 'ok' : c.readiness > 40 ? 'accent' : 'warn'} />
                        <span className="mono text-2xs text-ink-faint">{c.readiness}% ready</span>
                        <span className="text-2xs text-ink-faint">· {c.checklistMissing} missing</span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" />
                  </button>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Journey" subtitle="Where you are in the six-stage model." icon={<TrendingUp className="h-4 w-4" />} />
            <div className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink-muted">Current stage</span>
                <Badge tone="accent">{titleCase(stage ?? 'not set')}</Badge>
              </div>
              <Progress value={d.journey?.progress ?? 0} className="mt-2.5" showValue label="Milestone progress" />
              <ol className="mt-3 space-y-1.5">
                {d.milestones.slice(0, 5).map((m: any) => (
                  <li key={m.id} className="flex items-start gap-2 text-xs">
                    <span
                      className={cn(
                        'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                        m.status === 'done' ? 'bg-ok' : m.status === 'in_progress' ? 'bg-accent' : m.status === 'blocked' ? 'bg-danger' : 'bg-ink-faint/50',
                      )}
                    />
                    <span className={cn('min-w-0 flex-1 leading-relaxed', m.status === 'done' ? 'text-ink-faint line-through' : 'text-ink-dim')}>{m.title}</span>
                    {m.target_date ? <span className="shrink-0 text-2xs text-ink-faint">{formatDate(m.target_date, { year: undefined })}</span> : null}
                  </li>
                ))}
              </ol>
              <Button variant="ghost" size="sm" className="mt-2 w-full justify-between" onClick={() => navigate('/app/journey')}>
                Open journey <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Goals" icon={<Target className="h-4 w-4" />} action={<span className="text-2xs text-ink-faint">{d.goals.filter((g: any) => g.status === 'active').length} active</span>} />
            <ul className="divide-y divide-line/50">
              {d.goals.slice(0, 4).map((g: any) => (
                <li key={g.id} className="px-4 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs leading-relaxed text-ink-dim">{g.title}</p>
                    <span className="mono shrink-0 text-2xs text-ink-faint">{g.progress}%</span>
                  </div>
                  <Progress value={g.progress} className="mt-1.5" />
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Opportunities" subtitle="Synthetic demo listings — not live vacancies." icon={<Briefcase className="h-4 w-4" />} />
            <ul className="divide-y divide-line/50">
              {d.opportunities.map((j: any) => (
                <li key={j.id} className="px-4 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-ink">{j.title}</p>
                      <p className="truncate text-2xs text-ink-faint">{j.employer} · {j.location}</p>
                    </div>
                    <Badge tone="neutral">{j.matchSignal}%</Badge>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line/60 p-2">
              <Button variant="ghost" size="sm" className="w-full justify-between" onClick={() => navigate('/app/career')}>
                Open career <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent activity" subtitle="Your own audit trail entries." icon={<Clock className="h-4 w-4" />} />
            <ul className="divide-y divide-line/50">
              {d.activity.slice(0, 5).map((a: any) => (
                <li key={a.id} className="flex items-start justify-between gap-2 px-4 py-2">
                  <span className="min-w-0 text-2xs leading-relaxed text-ink-muted">
                    <span className="mono text-ink-dim">{a.action}</span>
                    <span className="block truncate text-ink-faint">{a.entity_type}{a.entity_id ? ` · ${a.entity_id}` : ''}</span>
                  </span>
                  <span className="shrink-0 text-2xs text-ink-faint">{relativeTime(a.created_at)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Modal
        open={taskOpen}
        onClose={() => setTaskOpen(false)}
        title="Create a task"
        description="Tasks appear on your Overview and Journey pages and are audited."
        footer={
          <>
            <Button variant="ghost" onClick={() => setTaskOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={createTask.isPending}
              disabled={newTask.title.trim().length < 2}
              onClick={() =>
                createTask.mutate(
                  { title: newTask.title, priority: newTask.priority, dueAt: newTask.dueAt || null },
                  {
                    onSuccess: () => {
                      setTaskOpen(false);
                      setNewTask({ title: '', priority: 'medium', dueAt: '' });
                      push({ title: 'Task created', tone: 'success' });
                    },
                    onError: (e) => push({ title: 'Could not create task', description: e.message, tone: 'danger' }),
                  },
                )
              }
            >
              Create task
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Title" required htmlFor="task-title">
            <Input id="task-title" value={newTask.title} onChange={(e) => setNewTask({ ...newTask, title: e.target.value })} placeholder="e.g. Request police certificate" maxLength={200} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Priority" htmlFor="task-priority">
              <Select id="task-priority" value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
            </Field>
            <Field label="Due date" htmlFor="task-due">
              <Input id="task-due" type="date" value={newTask.dueAt} onChange={(e) => setNewTask({ ...newTask, dueAt: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
