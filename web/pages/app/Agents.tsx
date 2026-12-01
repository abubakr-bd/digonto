import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowUpRight, Bot, CheckCircle2, ChevronDown, Clock, Cpu, Lock, ShieldCheck, Sparkles, XCircle,
} from 'lucide-react';
import { useApiQuery, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState } from '../../components/ui';
import { cn, relativeTime, titleCase } from '../../lib/format';

const statusTone = (s: string) => (s === 'completed' ? 'success' : s === 'awaiting_approval' ? 'warn' : s === 'blocked' ? 'danger' : 'neutral');

export default function Agents() {
  const agents = useApiQuery<any[]>(['agents'], '/ai/agents');
  const executions = useApiQuery<any[]>(['executions'], '/ai/executions');
  const [open, setOpen] = useState<string | null>(null);

  if (agents.isLoading) return <Page><LoadingPane /></Page>;
  if (agents.error) return <Page><ErrorPane error={agents.error} onRetry={() => agents.refetch()} /></Page>;

  const list = agents.data ?? [];
  const runs = executions.data ?? [];
  const awaiting = runs.filter((r) => r.status === 'awaiting_approval').length;
  const avg = runs.length ? Math.round(runs.reduce((s, r) => s + Number(r.latency_ms ?? 0), 0) / runs.length) : 0;

  return (
    <Page>
      <PageHeader
        eyebrow="Intelligence · Agents"
        title="Specialist agent registry"
        description="Seven scoped agents, a fixed tool allow-list, an approval gate for consequential actions and a visible execution trace."
        actions={
          <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('What should I do next?', true)}>
            Run the orchestrator
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5"><p className="label">Agents</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{list.length}</p><p className="mt-0.5 text-xs text-ink-muted">Each with a fixed tool scope</p></Card>
        <Card className="p-3.5"><p className="label">Executions</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{runs.length}</p><p className="mt-0.5 text-xs text-ink-muted">Last 30 recorded runs</p></Card>
        <Card className="p-3.5"><p className="label">Awaiting approval</p><p className="mt-1 text-2xl font-semibold tabular-nums text-warn">{awaiting}</p><p className="mt-0.5 text-xs text-ink-muted">Blocked on a human decision</p></Card>
        <Card className="p-3.5"><p className="label">Average latency</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{avg}<span className="text-sm text-ink-faint">ms</span></p><p className="mt-0.5 text-xs text-ink-muted">Deterministic pipeline</p></Card>
      </div>

      <InfoNote tone="warn" title="Simulated intelligence — real orchestration">
        No hosted language model is connected. The orchestrator is a working pipeline: intent detection → permission check → authorised context →
        agent selection → knowledge retrieval → structured response → validation → approval → action → audit. Response text is generated from templates
        grounded in your own records. It is labelled SIMULATED everywhere.
      </InfoNote>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((a: any) => (
          <Card key={a.slug} className="flex flex-col p-4">
            <div className="flex items-start justify-between gap-2">
              <span className="rounded-lg border border-accent/30 bg-accent/10 p-2 text-accent"><Bot className="h-4 w-4" /></span>
              <Badge tone={a.enabled ? 'success' : 'neutral'}>{a.enabled ? 'enabled' : 'disabled'}</Badge>
            </div>
            <h3 className="mt-2 text-sm font-semibold text-ink">{a.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{a.role}</p>
            <div className="mt-2.5">
              <p className="label mb-1">Scope</p>
              <p className="text-2xs leading-relaxed text-ink-dim">{a.scope}</p>
            </div>
            <div className="mt-2">
              <p className="label mb-1">Tools</p>
              <div className="flex flex-wrap gap-1">
                {a.tools.map((t: string) => <span key={t} className="mono rounded border border-line bg-navy-900 px-1.5 py-0.5 text-[0.5625rem] text-ink-muted">{t}</span>)}
              </div>
            </div>
            <div className="mt-2 flex items-start gap-1.5 text-2xs leading-relaxed text-warn/90">
              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" /> {a.escalation}
            </div>
            <div className="mt-auto flex items-center justify-between pt-3 text-2xs text-ink-faint">
              <span>v{a.version} · {a.executions} run{a.executions === 1 ? '' : 's'}</span>
              <button onClick={() => askDigonto(`Use the ${a.name} to review my current situation.`, true)} className="inline-flex items-center gap-1 text-accent hover:underline">
                Invoke <ArrowUpRight className="h-2.5 w-2.5" />
              </button>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-6">
        <Card>
          <CardHeader
            title="Execution trace"
            subtitle="Each run records intent, permission outcome, context used, knowledge hits, approval and side effects."
            icon={<Activity className="h-4 w-4" />}
            action={<Link to="/app/automations" className="text-2xs text-accent hover:underline">Workflows</Link>}
          />
          {runs.length === 0 ? <div className="p-4"><EmptyState title="No executions yet" description="Ask the assistant a question to create the first trace." /></div> : (
            <ul className="divide-y divide-line/50">
              {runs.map((r) => {
                const isOpen = open === r.id;
                return (
                  <li key={r.id}>
                    <button onClick={() => setOpen(isOpen ? null : r.id)} className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-navy-800/50">
                      <span className={cn('mt-0.5 rounded-md p-1.5', r.status === 'completed' ? 'bg-ok/10 text-ok' : r.status === 'awaiting_approval' ? 'bg-warn/10 text-warn' : 'bg-navy-700 text-ink-muted')}>
                        {r.status === 'completed' ? <CheckCircle2 className="h-3.5 w-3.5" /> : r.status === 'awaiting_approval' ? <Clock className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-medium text-ink">{titleCase(r.intent)}</p>
                          <Badge tone={statusTone(r.status)}>{titleCase(r.status)}</Badge>
                          <span className="mono text-2xs text-ink-faint">{r.agent_slug}</span>
                        </div>
                        <p className="mt-0.5 text-2xs text-ink-muted">{r.output_summary}</p>
                        <p className="mt-0.5 text-2xs text-ink-faint">{relativeTime(r.created_at)} · {r.latency_ms}ms · {r.steps.length} steps</p>
                      </div>
                      <ChevronDown className={cn('mt-1 h-3.5 w-3.5 shrink-0 text-ink-faint transition-transform', isOpen && 'rotate-180')} />
                    </button>
                    {isOpen ? (
                      <div className="border-t border-line/40 bg-navy-900/60 px-4 py-3">
                        <ol className="space-y-1">
                          {r.steps.map((s: string, i: number) => (
                            <li key={i} className="mono text-2xs text-ink-muted"><span className="text-ink-faint">{String(i + 1).padStart(2, '0')}</span> · {s}</li>
                          ))}
                        </ol>
                        {r.approval_id ? (
                          <Link to="/app/approvals" className="mt-2 inline-flex items-center gap-1 text-2xs text-warn hover:underline">
                            <Lock className="h-3 w-3" /> Open the approval gate
                          </Link>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <InfoNote tone="neutral" icon={<Cpu className="h-3.5 w-3.5" />} title="No arbitrary execution">
          Agents can only call the fixed tools listed on each card. There is no arbitrary SQL, shell or code execution path.
        </InfoNote>
        <InfoNote tone="neutral" icon={<Lock className="h-3.5 w-3.5" />} title="Least privilege">
          Every tool call is scoped to the signed-in profile. Cross-tenant attempts are denied and written to the audit log.
        </InfoNote>
        <InfoNote tone="neutral" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Human in the loop">
          External, irreversible or legal-adjacent actions halt at an approval request. The agent cannot approve its own proposal.
        </InfoNote>
      </div>
    </Page>
  );
}
