import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Flag, Plus, Route as RouteIcon, Target } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Progress, Select, Tabs, useToast, Textarea } from '../../components/ui';
import { cn, daysUntil, formatDate, priorityTone, relativeTime, titleCase } from '../../lib/format';

export default function Journey() {
  const journey = useApiQuery<any>(['journey'], '/journey');
  const tasks = useApiQuery<any[]>(['tasks'], '/tasks');
  const { push } = useToast();
  const [tab, setTab] = useState('milestones');
  const [goalOpen, setGoalOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [goal, setGoal] = useState({ title: '', category: 'career', targetDate: '' });
  const [task, setTask] = useState({ title: '', priority: 'medium', dueAt: '', description: '' });

  const patchMilestone = useApiMutation('PATCH', (v: any) => `/milestones/${v.id}`, [['journey'], ['overview']]);
  const patchTask = useApiMutation('PATCH', (v: any) => `/tasks/${v.id}`, [['tasks'], ['overview']]);
  const createGoal = useApiMutation('POST', () => '/goals', [['journey'], ['overview']]);
  const createTask = useApiMutation('POST', () => '/tasks', [['tasks'], ['overview']]);
  const updateJourney = useApiMutation('PATCH', () => '/journey', [['journey'], ['overview'], ['auth']]);

  if (journey.isLoading || tasks.isLoading) return <Page><LoadingPane /></Page>;
  if (journey.error) return <Page><ErrorPane error={journey.error} onRetry={() => journey.refetch()} /></Page>;
  const d = journey.data;
  const currentIndex = d.stages.findIndex((s: any) => s.key === d.journey?.stage_key);

  const nextMilestone = d.milestones.find((m: any) => m.status !== 'done');

  return (
    <Page>
      <PageHeader
        eyebrow="Journey"
        title="Your settlement lifecycle"
        description="Six configurable stages, milestones and goals. Nothing here is a legal determination — it is your own plan."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Target className="h-3.5 w-3.5" />} onClick={() => setGoalOpen(true)}>New goal</Button>
            <Button variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setTaskOpen(true)}>New task</Button>
          </>
        }
      />

      <Card className="mb-4">
        <CardHeader
          title="Stage progression"
          subtitle="Stages are configurable. You can move backward or forward — journeys are not linear for everyone."
          icon={<RouteIcon className="h-4 w-4" />}
          action={
            <Select
              aria-label="Change journey stage"
              value={d.journey?.stage_key ?? ''}
              onChange={(e) => updateJourney.mutate({ stageKey: e.target.value } as any, { onSuccess: () => push({ title: 'Journey stage updated', tone: 'success' }) })}
              className="h-8 w-48 text-xs"
            >
              {d.stages.map((s: any) => (
                <option key={s.key} value={s.key}>{s.name}</option>
              ))}
            </Select>
          }
        />
        <div className="p-4">
          <ol className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
            {d.stages.map((s: any, i: number) => {
              const done = i < currentIndex;
              const active = i === currentIndex;
              return (
                <li
                  key={s.key}
                  className={cn(
                    'rounded-lg border p-2.5',
                    active ? 'border-accent/50 bg-accent/[0.07]' : done ? 'border-ok/25 bg-ok/[0.04]' : 'border-line/70 bg-navy-900/40',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn('mono text-2xs', active ? 'text-accent' : done ? 'text-ok' : 'text-ink-faint')}>0{i + 1}</span>
                    {done ? <CheckCircle2 className="h-3 w-3 text-ok" /> : active ? <span className="h-1.5 w-1.5 rounded-full bg-accent" /> : null}
                  </div>
                  <p className={cn('mt-1 text-xs font-medium leading-snug', active ? 'text-ink' : 'text-ink-dim')}>{s.name}</p>
                  <p className="mt-0.5 text-2xs leading-relaxed text-ink-faint">{s.nameBn}</p>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line/60 bg-navy-900/50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-2xs text-ink-faint">Current stage focus</p>
              <p className="text-xs text-ink-dim">{d.stages[currentIndex]?.description ?? 'Set a stage to see guidance.'}</p>
            </div>
            <div className="flex items-center gap-2">
              <Progress value={d.journey?.progress ?? 0} className="w-32" showValue />
              <Button size="sm" variant="outline" onClick={() => askDigonto('What should I do next?', true)}>Ask for next step</Button>
            </div>
          </div>
        </div>
      </Card>

      {nextMilestone ? (
        <div className="mb-4">
          <InfoNote tone="accent" icon={<Flag className="h-3.5 w-3.5" />} title="Next milestone">
            {nextMilestone.title}
            {nextMilestone.target_date ? ` · target ${formatDate(nextMilestone.target_date)}` : ''}
          </InfoNote>
        </div>
      ) : null}

      <Tabs
        tabs={[
          { key: 'milestones', label: 'Milestones', count: d.milestones.length },
          { key: 'goals', label: 'Goals', count: d.goals.length },
          { key: 'tasks', label: 'Tasks', count: tasks.data?.length ?? 0 },
        ]}
        value={tab}
        onChange={setTab}
        className="mb-4"
      />

      {tab === 'milestones' ? (
        <Card>
          <ul className="divide-y divide-line/50">
            {d.milestones.map((m: any) => (
              <li key={m.id} className="flex items-start gap-3 px-4 py-3">
                <button
                  onClick={() =>
                    patchMilestone.mutate({
                      id: m.id,
                      status: m.status === 'done' ? 'pending' : m.status === 'in_progress' ? 'done' : 'in_progress',
                    })
                  }
                  className="mt-0.5"
                  aria-label={`Advance milestone ${m.title}`}
                >
                  {m.status === 'done' ? <CheckCircle2 className="h-4.5 w-4.5 text-ok" /> : m.status === 'in_progress' ? <span className="mt-0.5 block h-4 w-4 rounded-full border-2 border-accent border-t-transparent" /> : <Circle className="h-4.5 w-4.5 text-ink-faint" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={cn('text-[0.8125rem] font-medium', m.status === 'done' ? 'text-ink-faint line-through' : 'text-ink')}>{m.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-2xs text-ink-faint">
                    <Badge tone={m.status === 'done' ? 'success' : m.status === 'in_progress' ? 'accent' : m.status === 'blocked' ? 'danger' : 'neutral'}>
                      {titleCase(m.status)}
                    </Badge>
                    {m.target_date ? <span>target {formatDate(m.target_date)}</span> : <span>no target date</span>}
                    {m.completed_at ? <span>completed {formatDate(m.completed_at)}</span> : null}
                  </div>
                </div>
                <Select
                  aria-label={`Status for ${m.title}`}
                  value={m.status}
                  onChange={(e) => patchMilestone.mutate({ id: m.id, status: e.target.value })}
                  className="h-7 w-32 text-2xs"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In progress</option>
                  <option value="done">Done</option>
                  <option value="blocked">Blocked</option>
                </Select>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {tab === 'goals' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {d.goals.length === 0 ? (
            <EmptyState className="md:col-span-2" title="No goals yet" description="Goals link to tasks, learning plans and agent suggestions." action={<Button size="sm" onClick={() => setGoalOpen(true)}>Create a goal</Button>} />
          ) : (
            d.goals.map((g: any) => (
              <Card key={g.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[0.8125rem] font-medium leading-snug text-ink">{g.title}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge tone="neutral">{titleCase(g.category)}</Badge>
                      <Badge tone={g.status === 'done' ? 'success' : 'info'}>{titleCase(g.status)}</Badge>
                    </div>
                  </div>
                  <span className="mono text-xs text-ink-muted">{g.progress}%</span>
                </div>
                <Progress value={g.progress} className="mt-2.5" />
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-2xs text-ink-faint">{g.target_date ? `target ${formatDate(g.target_date)}` : 'no target date'}</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => updateJourneyGoal(g.id, g.status === 'done' ? 'active' : 'done')}
                  >
                    {g.status === 'done' ? 'Reopen' : 'Mark done'}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : null}

      {tab === 'tasks' ? (
        <Card>
          <CardHeader title="All tasks" subtitle="Complete a task with the circle. Overdue items are highlighted." action={<Button size="sm" variant="outline" onClick={() => setTaskOpen(true)}>New task</Button>} />
          <ul className="divide-y divide-line/50">
            {tasks.data?.map((t: any) => {
              const due = daysUntil(t.due_at);
              return (
                <li key={t.id} className="flex items-start gap-2.5 px-4 py-2.5">
                  <button
                    onClick={() => patchTask.mutate({ id: t.id, status: t.status === 'done' ? 'todo' : 'done' })}
                    className="mt-0.5"
                    aria-label={`Toggle ${t.title}`}
                  >
                    {t.status === 'done' ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <Circle className="h-4 w-4 text-ink-faint hover:text-accent" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={cn('text-[0.8125rem]', t.status === 'done' ? 'text-ink-faint line-through' : 'text-ink')}>{t.title}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-2xs text-ink-faint">
                      <Badge tone={priorityTone(t.priority)}>{t.priority}</Badge>
                      <span>{titleCase(t.status)}</span>
                      {t.case_title ? <Link to={`/app/cases/${t.case_id}`} className="text-accent hover:underline">{t.case_title}</Link> : null}
                      <span>· {t.source}</span>
                    </div>
                  </div>
                  <span className={cn('shrink-0 text-2xs', due !== null && due < 0 && t.status !== 'done' ? 'text-danger' : 'text-ink-faint')}>
                    {t.due_at ? formatDate(t.due_at, { year: undefined }) : '—'}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      <Modal
        open={goalOpen}
        onClose={() => setGoalOpen(false)}
        title="Create a goal"
        description="Goals connect your tasks, learning plan and agent suggestions."
        footer={
          <>
            <Button variant="ghost" onClick={() => setGoalOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={createGoal.isPending}
              disabled={goal.title.trim().length < 3}
              onClick={() =>
                createGoal.mutate(goal as any, {
                  onSuccess: () => {
                    setGoalOpen(false);
                    setGoal({ title: '', category: 'career', targetDate: '' });
                    push({ title: 'Goal created', tone: 'success' });
                  },
                  onError: (e) => push({ title: 'Could not create goal', description: e.message, tone: 'danger' }),
                })
              }
            >
              Create goal
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Goal" required>
            <Input value={goal.title} onChange={(e) => setGoal({ ...goal, title: e.target.value })} placeholder="e.g. Complete ECA before the deadline window" maxLength={200} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select value={goal.category} onChange={(e) => setGoal({ ...goal, category: e.target.value })}>
                {['immigration', 'career', 'credentials', 'language', 'housing', 'benefits', 'community'].map((c) => (
                  <option key={c} value={c}>{titleCase(c)}</option>
                ))}
              </Select>
            </Field>
            <Field label="Target date">
              <Input type="date" value={goal.targetDate} onChange={(e) => setGoal({ ...goal, targetDate: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>

      <Modal
        open={taskOpen}
        onClose={() => setTaskOpen(false)}
        title="Create a task"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTaskOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={createTask.isPending}
              disabled={task.title.trim().length < 2}
              onClick={() =>
                createTask.mutate({ ...task, dueAt: task.dueAt || null } as any, {
                  onSuccess: () => {
                    setTaskOpen(false);
                    setTask({ title: '', priority: 'medium', dueAt: '', description: '' });
                    push({ title: 'Task created', tone: 'success' });
                  },
                  onError: (e) => push({ title: 'Could not create task', description: e.message, tone: 'danger' }),
                })
              }
            >
              Create task
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Title" required>
            <Input value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} maxLength={200} />
          </Field>
          <Field label="Description">
            <Textarea value={task.description} onChange={(e) => setTask({ ...task, description: e.target.value })} maxLength={2000} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Priority">
              <Select value={task.priority} onChange={(e) => setTask({ ...task, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
            </Field>
            <Field label="Due date">
              <Input type="date" value={task.dueAt} onChange={(e) => setTask({ ...task, dueAt: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>
    </Page>
  );

  function updateJourneyGoal(id: string, status: string) {
    // Goals are updated through the dedicated endpoint; reuse mutation cache keys.
    void import('../../lib/api').then(({ api }) =>
      api('PATCH', `/goals/${id}`, { status }).then(() => {
        void journey.refetch();
        push({ title: `Goal ${status === 'done' ? 'completed' : 'reopened'}`, tone: 'success' });
      }),
    );
  }
}
