import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, CheckCircle2, Clock, GitBranch, Lock, Play, ShieldCheck, SkipForward, Workflow, XCircle,
} from 'lucide-react';
import { useApiQuery, useApiMutation } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Tabs, useToast } from '../../components/ui';
import { cn, relativeTime, titleCase } from '../../lib/format';

const stepIcon = (status: string) =>
  status === 'done' ? <CheckCircle2 className="h-3.5 w-3.5 text-ok" /> : status === 'blocked' ? <Lock className="h-3.5 w-3.5 text-warn" /> : status === 'skipped' ? <SkipForward className="h-3.5 w-3.5 text-ink-faint" /> : <Clock className="h-3.5 w-3.5 text-ink-faint" />;

export default function Automations() {
  const { push } = useToast();
  const [tab, setTab] = useState('catalog');
  const workflows = useApiQuery<any[]>(['workflows'], '/workflows');
  const executions = useApiQuery<any[]>(['workflow-executions'], '/workflows/executions');
  const run = useApiMutation('POST', (v: any) => `/workflows/${v.slug}/run`, [['workflows'], ['workflow-executions'], ['overview'], ['approvals'], ['tasks'], ['notifications']]);

  if (workflows.isLoading) return <Page><LoadingPane /></Page>;
  if (workflows.error) return <Page><ErrorPane error={workflows.error} onRetry={() => workflows.refetch()} /></Page>;

  const catalog = workflows.data ?? [];
  const runs = executions.data ?? [];

  return (
    <Page>
      <PageHeader
        eyebrow="Intelligence · Automations"
        title="Workflow engine"
        description="Explicit, typed steps with bounded side effects. Any step that could send, submit or change something irreversible halts for human approval."
        actions={<Button variant="outline" size="sm" icon={<ShieldCheck className="h-3.5 w-3.5" />} onClick={() => setTab('runs')}>View execution history</Button>}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-3.5"><p className="label">Workflows</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{catalog.length}</p><p className="mt-0.5 text-xs text-ink-muted">Each mapped to a real trigger</p></Card>
        <Card className="p-3.5"><p className="label">Runs recorded</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{runs.length}</p><p className="mt-0.5 text-xs text-ink-muted">Last 40 for this profile</p></Card>
        <Card className="p-3.5"><p className="label">Awaiting approval</p><p className="mt-1 text-2xl font-semibold tabular-nums text-warn">{runs.filter((r) => r.status === 'awaiting_approval').length}</p><p className="mt-0.5 text-xs text-ink-muted">Execution paused at a gate</p></Card>
      </div>

      <InfoNote tone="neutral" title="Bounded automation">
        Steps are declared in the workflow definition and executed by fixed code. There is no arbitrary script, no unrestricted SQL and no external
        send. Rejecting an approval cancels the remaining chain and records the decision.
      </InfoNote>

      <Tabs className="mb-3 mt-4" value={tab} onChange={setTab} tabs={[{ key: 'catalog', label: 'Catalog', count: catalog.length }, { key: 'runs', label: 'Executions', count: runs.length }]} />

      {tab === 'catalog' ? (
        <div className="space-y-3">
          {catalog.map((w: any) => (
            <Card key={w.id}>
              <CardHeader
                title={w.name}
                subtitle={w.description}
                icon={<Workflow className="h-4 w-4" />}
                action={
                  <Button
                    size="sm" variant="primary" icon={<Play className="h-3 w-3" />}
                    loading={run.isPending && (run.variables as any)?.slug === w.slug}
                    onClick={() => run.mutate({ slug: w.slug }, {
                      onSuccess: (res: any) => push({
                        title: res.status === 'awaiting_approval' ? 'Paused for approval' : 'Workflow completed',
                        description: res.status === 'awaiting_approval' ? 'Open Approvals to decide the next step.' : `${res.steps?.length ?? 0} steps executed.`,
                        tone: res.status === 'awaiting_approval' ? 'warn' : 'success',
                      }),
                      onError: (e) => push({ title: 'Workflow failed', description: e.message, tone: 'danger' }),
                    })}
                  >
                    Run now
                  </Button>
                }
              />
              <div className="flex flex-wrap items-center gap-1.5 border-b border-line/50 px-4 py-2">
                <Badge tone="neutral">trigger: {w.trigger_type}</Badge>
                <Badge tone={w.enabled ? 'success' : 'neutral'}>{w.enabled ? 'enabled' : 'disabled'}</Badge>
                {w.requires_approval ? <Badge tone="warn">approval gate</Badge> : <Badge tone="accent">no approval needed</Badge>}
                <span className="ml-auto text-2xs text-ink-faint">{w.executions} run{w.executions === 1 ? '' : 's'}</span>
              </div>
              <ol className="divide-y divide-line/40">
                {(w.steps ?? []).map((s: any, i: number) => (
                  <li key={s.key} className="flex items-start gap-3 px-4 py-2.5">
                    <span className="mono mt-0.5 text-2xs text-ink-faint">{String(i + 1).padStart(2, '0')}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs text-ink-dim">{s.label}</p>
                        <Badge tone="neutral">{s.type}</Badge>
                        {s.requiresApproval ? <Badge tone="warn"><Lock className="h-2.5 w-2.5" /> approval</Badge> : null}
                      </div>
                    </div>
                    <ArrowRight className="mt-0.5 h-3 w-3 text-ink-faint" />
                  </li>
                ))}
              </ol>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardHeader title="Execution history" subtitle="Step-level outcomes, including blocked and skipped steps." icon={<GitBranch className="h-4 w-4" />} />
          {runs.length === 0 ? <div className="p-4"><EmptyState title="No executions" description="Run a workflow from the catalog." /></div> : (
            <ul className="divide-y divide-line/50">
              {runs.map((r) => (
                <li key={r.id} className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[0.8125rem] font-medium text-ink">{r.workflow_name}</p>
                    <Badge tone={r.status === 'completed' ? 'success' : r.status === 'awaiting_approval' ? 'warn' : r.status === 'failed' ? 'danger' : 'neutral'}>{titleCase(r.status)}</Badge>
                    <span className="text-2xs text-ink-faint">{relativeTime(r.started_at)} · {r.trigger_note}</span>
                    {r.approval_id ? <Link to="/app/approvals" className="text-2xs text-warn hover:underline">approval</Link> : null}
                  </div>
                  <ol className="mt-2 grid gap-1 sm:grid-cols-2">
                    {(r.steps ?? []).map((s: any, i: number) => {
                      if (typeof s === 'string') {
                        return <li key={i} className="mono text-2xs text-ink-muted">· {s}</li>;
                      }
                      return (
                        <li key={i} className={cn('flex items-start gap-1.5 text-2xs', s.status === 'blocked' ? 'text-warn' : s.status === 'skipped' ? 'text-ink-faint' : 'text-ink-muted')}>
                          {stepIcon(s.status)}
                          <span><span className="text-ink-dim">{s.label}:</span> {s.output ?? titleCase(s.status)}</span>
                        </li>
                      );
                    })}
                  </ol>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </Page>
  );
}
