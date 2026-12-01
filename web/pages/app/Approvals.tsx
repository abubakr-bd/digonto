import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, Lock, ShieldAlert, ShieldCheck, XCircle } from 'lucide-react';
import { useApiQuery, useApiMutation } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Modal, Tabs, Textarea, useToast } from '../../components/ui';
import { relativeTime, titleCase } from '../../lib/format';

export default function Approvals() {
  const { push } = useToast();
  const [tab, setTab] = useState('pending');
  const [decision, setDecision] = useState<{ approval: any; decision: 'approved' | 'rejected' } | null>(null);
  const [note, setNote] = useState('');
  const approvals = useApiQuery<any[]>(['approvals'], '/approvals');
  const decide = useApiMutation('POST', (v: any) => `/approvals/${v.id}/decide`, [
    ['approvals'], ['overview'], ['career'], ['workflow-executions'], ['community'], ['tasks'], ['notifications'], ['documents'],
  ]);

  if (approvals.isLoading) return <Page><LoadingPane /></Page>;
  if (approvals.error) return <Page><ErrorPane error={approvals.error} onRetry={() => approvals.refetch()} /></Page>;

  const all = approvals.data ?? [];
  const pending = all.filter((a) => a.status === 'pending');
  const decided = all.filter((a) => a.status !== 'pending');
  const rows = tab === 'pending' ? pending : decided;

  return (
    <Page>
      <PageHeader
        eyebrow="Control · Approvals"
        title="Approval gates"
        description="Agents and workflows cannot send, submit, share or change something consequential without a human decision here."
        actions={<Badge tone={pending.length ? 'warn' : 'success'}>{pending.length} pending</Badge>}
      />

      <InfoNote tone="neutral" icon={<Lock className="h-3.5 w-3.5" />} title="Why this exists">
        The approval layer is the boundary between “the system prepared something” and “the system did something”. Approving resumes the paused workflow;
        rejecting cancels the remaining chain and records the decision. Both outcomes are audited.
      </InfoNote>

      <Tabs className="mb-3 mt-4" value={tab} onChange={setTab} tabs={[{ key: 'pending', label: 'Pending', count: pending.length }, { key: 'decided', label: 'Decided', count: decided.length }]} />

      {rows.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={tab === 'pending' ? 'Nothing waiting' : 'No decisions yet'}
          description={tab === 'pending' ? 'Every approval has been decided. Agents cannot act without one.' : 'Approved and rejected requests will appear here.'}
        />
      ) : (
        <div className="space-y-3">
          {rows.map((a) => {
            const p = a.payload ?? {};
            return (
              <Card key={a.id}>
                <CardHeader
                  title={a.summary}
                  subtitle={`${a.action_type} · requested by ${a.requested_by ?? 'system'} · ${relativeTime(a.created_at)}`}
                  icon={a.status === 'pending' ? <Clock className="h-4 w-4" /> : a.status === 'approved' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  action={
                    <div className="flex items-center gap-1.5">
                      <Badge tone={a.risk === 'high' ? 'danger' : a.risk === 'medium' ? 'warn' : 'neutral'}>{a.risk} risk</Badge>
                      <Badge tone={a.status === 'pending' ? 'warn' : a.status === 'approved' ? 'success' : 'danger'}>{titleCase(a.status)}</Badge>
                    </div>
                  }
                />
                <div className="p-4">
                  {p.before || p.after ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {p.before ? (
                        <div className="rounded-lg border border-line/70 bg-navy-900 p-3">
                          <p className="label mb-1">Before</p>
                          <p className="text-xs leading-relaxed text-ink-muted">{p.before}</p>
                        </div>
                      ) : null}
                      {p.after ? (
                        <div className="rounded-lg border border-accent/30 bg-accent/[0.04] p-3">
                          <p className="label mb-1 text-accent-light">Proposed</p>
                          <p className="text-xs leading-relaxed text-ink-dim">{p.after}</p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {Object.keys(p).length > 0 && !p.before && !p.after ? (
                    <dl className="grid gap-1.5 rounded-lg border border-line/70 bg-navy-900 p-3 sm:grid-cols-2">
                      {Object.entries(p).map(([k, v]) => (
                        <div key={k}>
                          <dt className="label">{titleCase(k)}</dt>
                          <dd className="text-xs text-ink-dim">{typeof v === 'string' ? v : JSON.stringify(v)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}

                  {a.decision_note ? <p className="mt-2 text-2xs text-ink-faint">Decision note: {a.decision_note}</p> : null}

                  {a.status === 'pending' ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Button size="sm" variant="primary" icon={<CheckCircle2 className="h-3.5 w-3.5" />} onClick={() => { setDecision({ approval: a, decision: 'approved' }); setNote(''); }}>
                        Approve
                      </Button>
                      <Button size="sm" variant="danger" icon={<XCircle className="h-3.5 w-3.5" />} onClick={() => { setDecision({ approval: a, decision: 'rejected' }); setNote(''); }}>
                        Reject
                      </Button>
                      {a.target_type === 'workflow_execution' ? <Link to="/app/automations" className="text-2xs text-ink-faint hover:text-accent">view workflow</Link> : null}
                      {a.action_type?.startsWith('referral') ? <Link to="/app/community" className="text-2xs text-ink-faint hover:text-accent">view referral</Link> : null}
                    </div>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-4">
        <InfoNote tone="warn" icon={<ShieldAlert className="h-3.5 w-3.5" />} title="What approval does not mean">
          Approving a workflow step does not mean Digonto has verified a legal requirement or made a decision on your behalf. It means you authorised the
          prepared action. Legal questions still belong with a licensed professional.
        </InfoNote>
      </div>

      <Modal
        open={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={decision?.decision === 'approved' ? 'Approve this action?' : 'Reject this action?'}
        description={decision?.approval?.summary}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDecision(null)}>Cancel</Button>
            <Button
              variant={decision?.decision === 'approved' ? 'primary' : 'danger'}
              loading={decide.isPending}
              onClick={() => {
                if (!decision) return;
                decide.mutate(
                  { id: decision.approval.id, decision: decision.decision, note: note || undefined } as any,
                  {
                    onSuccess: () => {
                      push({ title: decision.decision === 'approved' ? 'Approved' : 'Rejected', description: 'The decision was recorded and the workflow resumed or cancelled.', tone: 'success' });
                      setDecision(null);
                      setNote('');
                    },
                    onError: (e) => push({ title: 'Could not record decision', description: e.message, tone: 'danger' }),
                  },
                );
              }}
            >
              {decision?.decision === 'approved' ? 'Approve & resume' : 'Reject & cancel'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" /> This decision is written to the audit trail with your role and timestamp.
          </div>
          <Field label="Decision note (optional)">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Why are you approving or rejecting this?" />
          </Field>
          <div className="rounded-lg border border-line/70 bg-navy-900 p-3 text-xs text-ink-muted">
            <p className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 text-accent" /> {decision?.approval?.action_type}</p>
            <p className="mt-1 text-2xs text-ink-faint">Target: {decision?.approval?.target_type} · {decision?.approval?.target_id}</p>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
