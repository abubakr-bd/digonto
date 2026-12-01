import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Languages, PlayCircle, Sparkles, Target, TrendingUp } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Progress, Tabs, useToast } from '../../components/ui';
import { cn, formatDate, titleCase } from '../../lib/format';

export default function Language() {
  const { push } = useToast();
  const lang = useApiQuery<any>(['language'], '/language');
  const [tab, setTab] = useState('plan');
  const update = useApiMutation('PATCH', (v: any) => `/learning/${v.id}`, [['language'], ['overview']]);

  const rows = lang.data?.progress ?? [];
  const courses = lang.data?.courses ?? [];

  const stats = useMemo(() => {
    const done = rows.filter((r: any) => r.status === 'done');
    const scores = done.map((r: any) => r.score).filter((s: any) => typeof s === 'number');
    return {
      done: done.length,
      total: rows.length,
      minutes: rows.reduce((s: number, r: any) => s + Number(r.minutes ?? 0), 0),
      avg: scores.length ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length) : null,
      pct: rows.length ? Math.round((done.length / rows.length) * 100) : 0,
    };
  }, [rows]);

  if (lang.isLoading) return <Page><LoadingPane /></Page>;
  if (lang.error) return <Page><ErrorPane error={lang.error} onRetry={() => lang.refetch()} /></Page>;

  const byDay = new Map<number, any[]>();
  for (const r of rows) {
    const day = Number(r.plan_day ?? 0);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(r);
  }

  const toggle = (r: any) =>
    update.mutate(
      { id: r.id, status: r.status === 'done' ? 'todo' : 'done' } as any,
      {
        onSuccess: () => push({ title: r.status === 'done' ? 'Lesson reopened' : 'Lesson completed', tone: 'success' }),
        onError: (e) => push({ title: 'Could not update lesson', description: e.message, tone: 'danger' }),
      },
    );

  return (
    <Page>
      <PageHeader
        eyebrow="Growth · Language"
        title="Language plan"
        description="A 30-day plan grounded in your recorded progress. Text-based practice only — pronunciation scoring is not available in this build."
        actions={
          <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('Create a 30-day English plan', true)}>
            Build my 30-day plan
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5"><p className="label">Lessons done</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{stats.done}<span className="text-sm text-ink-faint">/{stats.total}</span></p><Progress value={stats.pct} className="mt-2" /></Card>
        <Card className="p-3.5"><p className="label">Practice time</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{stats.minutes}<span className="text-sm text-ink-faint">m</span></p><p className="mt-0.5 text-xs text-ink-muted">Recorded lesson minutes</p></Card>
        <Card className="p-3.5"><p className="label">Average score</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{stats.avg ?? '—'}{stats.avg ? '%' : ''}</p><p className="mt-0.5 text-xs text-ink-muted">Completed lessons only</p></Card>
        <Card className="p-3.5"><p className="label">Active goal</p><p className="mt-1 truncate text-sm font-semibold text-ink">{lang.data?.goal?.title ?? 'No language goal'}</p><p className="mt-0.5 text-xs text-ink-muted">{lang.data?.goal ? `${lang.data.goal.progress}% progress` : 'Set one from the AI panel'}</p></Card>
      </div>

      <InfoNote tone="neutral" icon={<Languages className="h-3.5 w-3.5" />} title="Honest scope">
        Lessons are structured text exercises and prompts. There is no audio model, no speech recognition and no automated pronunciation score in this build.
        Scores shown are recorded practice results, not a predicted test band.
      </InfoNote>

      <Tabs className="mb-3 mt-4" value={tab} onChange={setTab} tabs={[{ key: 'plan', label: '30-day plan', count: byDay.size }, { key: 'courses', label: 'Courses', count: courses.length }]} />

      {tab === 'plan' ? (
        <div className="space-y-3">
          {rows.length === 0 ? <EmptyState icon={<BookOpen className="h-5 w-5" />} title="No plan yet" description="Ask Digonto to build a 30-day plan from your goal and current level." /> : null}
          {[...byDay.entries()].sort((a, b) => a[0] - b[0]).map(([day, items]) => {
            const done = items.filter((i) => i.status === 'done').length;
            return (
              <Card key={day}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-2xs font-semibold text-accent-light">D{day}</span>
                    <p className="text-xs font-semibold text-ink">Day {day}</p>
                    <Badge tone={done === items.length ? 'success' : 'neutral'}>{done}/{items.length} done</Badge>
                  </div>
                  <span className="text-2xs text-ink-faint">{items.reduce((s, i) => s + Number(i.minutes ?? 0), 0)} min planned</span>
                </div>
                <ul className="divide-y divide-line/50">
                  {items.map((i: any) => (
                    <li key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                      <button
                        onClick={() => toggle(i)}
                        className={cn('shrink-0 transition-colors', i.status === 'done' ? 'text-ok' : 'text-ink-faint hover:text-accent')}
                        aria-label={`Mark "${i.title}" ${i.status === 'done' ? 'incomplete' : 'complete'}`}
                      >
                        {i.status === 'done' ? <CheckCircle2 className="h-4 w-4" /> : <PlayCircle className="h-4 w-4" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-xs', i.status === 'done' ? 'text-ink-faint line-through' : 'text-ink-dim')}>{i.title}</p>
                        <p className="text-2xs text-ink-faint">{i.course_title} · {titleCase(i.status)}{i.score ? ` · score ${i.score}%` : ''}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-2xs text-ink-faint"><Clock className="h-3 w-3" /> {i.minutes}m</span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {courses.map((c: any) => {
            const items = rows.filter((r: any) => r.course_id === c.id);
            const done = items.filter((r: any) => r.status === 'done').length;
            const pct = items.length ? Math.round((done / items.length) * 100) : 0;
            return (
              <Card key={c.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="accent">{c.level}</Badge>
                      <Badge tone="neutral">{titleCase(c.focus)}</Badge>
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-ink">{c.title}</h3>
                  </div>
                  <span className="text-2xs text-ink-faint">{c.lessons} lessons</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{c.description}</p>
                <Progress value={pct} className="mt-3" showValue label={`${done}/${items.length} planned lessons`} tone={pct === 100 ? 'ok' : 'accent'} />
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-4">
        <InfoNote tone="accent" icon={<Target className="h-3.5 w-3.5" />} title="How the plan adapts">
          Completing lessons updates the recorded plan. The Language agent builds the next block from your actual completion and scores, and creates tasks
          instead of claiming a guaranteed test result.
        </InfoNote>
      </div>
    </Page>
  );
}
