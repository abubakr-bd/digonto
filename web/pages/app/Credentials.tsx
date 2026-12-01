import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, Circle, ExternalLink, GraduationCap, ShieldAlert, Sparkles } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Progress, useToast } from '../../components/ui';
import { formatDate, relativeTime, titleCase } from '../../lib/format';

const statusTone = (s: string) => {
  if (s === 'COMPLETED') return 'success' as const;
  if (s === 'ACTION_REQUIRED') return 'danger' as const;
  if (s === 'WAITING_FOR_DOCUMENTS') return 'warn' as const;
  if (s === 'IN_PROGRESS' || s === 'SUBMITTED' || s === 'UNDER_REVIEW') return 'accent' as const;
  return 'neutral' as const;
};

export default function Credentials() {
  const { push } = useToast();
  const creds = useApiQuery<any>(['credentials'], '/credentials');
  const advance = useApiMutation('POST', (v: any) => `/credentials/${v.id}/advance`, [['credentials'], ['overview']]);

  if (creds.isLoading) return <Page><LoadingPane /></Page>;
  if (creds.error) return <Page><ErrorPane error={creds.error} onRetry={() => creds.refetch()} /></Page>;
  const d = creds.data;

  return (
    <Page>
      <PageHeader
        eyebrow="Growth · Credentials"
        title="Credential recognition"
        description="Understand the process, organise the checklist and reach the designated evaluator. Digonto never states an equivalency outcome."
        actions={
          <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('Explain the credential assessment process for my degree.', true)}>
            Ask about my degree
          </Button>
        }
      />

      <div className="mb-4">
        <InfoNote tone="warn" icon={<ShieldAlert className="h-3.5 w-3.5" />} title="Boundary">
          Only a designated assessment body or licensing regulator can decide equivalency or recognition. Digonto organises documents and explains
          published steps. It does not predict, guarantee or imply an outcome.
        </InfoNote>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          {d.evaluations.length === 0 ? (
            <EmptyState icon={<GraduationCap className="h-5 w-5" />} title="No credential evaluations yet" description="Add an education record and start an assessment with a designated body." />
          ) : (
            d.evaluations.map((e: any) => (
              <Card key={e.id}>
                <CardHeader
                  title={e.credential_name}
                  subtitle={`${e.institution} · ${e.country}${e.graduation_year ? ` · ${e.graduation_year}` : ''}`}
                  icon={<GraduationCap className="h-4 w-4" />}
                  action={<Badge tone={statusTone(e.status)}>{titleCase(e.status)}</Badge>}
                />
                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                    <span className="text-ink-muted">Assessment body: <span className="text-ink-dim">{e.body}</span></span>
                    {e.reference ? <span className="text-ink-muted">Reference: <span className="mono text-ink-dim">{e.reference}</span></span> : null}
                    <span className="text-ink-muted">Updated {relativeTime(e.updated_at)}</span>
                  </div>

                  <Progress value={e.progress} className="mt-3" showValue label="Checklist progress" tone={e.progress === 100 ? 'ok' : 'accent'} />

                  <ol className="mt-3 space-y-1.5">
                    {(e.checklist ?? []).map((c: any, i: number) => (
                      <li key={i} className="flex items-start gap-2 text-xs">
                        {c.done ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> : <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-faint" />}
                        <span className={c.done ? 'text-ink-faint line-through' : 'text-ink-dim'}>{c.label}</span>
                      </li>
                    ))}
                  </ol>

                  {e.notes ? <p className="mt-3 rounded-lg border border-line/70 bg-navy-900 px-3 py-2 text-xs leading-relaxed text-ink-muted">{e.notes}</p> : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={e.progress === 100}
                      loading={advance.isPending && (advance.variables as any)?.id === e.id}
                      onClick={() => advance.mutate({ id: e.id }, {
                        onSuccess: (res: any) => push({ title: 'Checklist advanced', description: `${res.progress}% complete`, tone: 'success' }),
                        onError: (err) => push({ title: 'Could not advance', description: err.message, tone: 'danger' }),
                      })}
                    >
                      {e.progress === 100 ? 'Checklist complete' : 'Mark next step done'}
                    </Button>
                    <Link to={e.case_id ? `/app/cases/${e.case_id}` : '/app/cases'} className="inline-flex items-center gap-1 text-2xs text-accent hover:underline">
                      {e.case_id ? 'Open linked case' : 'View immigration cases'} <ArrowUpRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Education records" subtitle="What Digonto can see. Unverified records stay labelled." icon={<GraduationCap className="h-4 w-4" />} />
            <ul className="divide-y divide-line/50">
              {d.education.map((e: any) => (
                <li key={e.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                  <div>
                    <p className="text-xs font-medium text-ink">{e.qualification}</p>
                    <p className="text-2xs text-ink-faint">{e.institution} · {e.country} · {e.graduation_year}</p>
                  </div>
                  <Badge tone={e.verified ? 'success' : 'neutral'}>{e.verified ? 'verified' : 'unverified'}</Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Designated bodies" subtitle="Open the official page to confirm current requirements and fees." icon={<ExternalLink className="h-4 w-4" />} />
            <ul className="divide-y divide-line/50">
              {d.bodies.map((b: any) => (
                <li key={b.id} className="px-4 py-2.5">
                  <p className="text-xs font-medium text-ink">{b.name}</p>
                  <p className="text-2xs text-ink-faint">{b.jurisdiction} · {b.type}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <a href={b.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-2xs text-accent hover:underline">
                      Official site <ArrowUpRight className="h-2.5 w-2.5" />
                    </a>
                    <span className="text-2xs text-ink-faint">checked {b.verified_at ? formatDate(b.verified_at) : 'not verified'}</span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <InfoNote tone="neutral" title="What Digonto will not do">
            It will not translate a foreign GPA into a Canadian equivalent, will not say a degree “counts as” a Canadian credential, and will not promise
            a licensing outcome. Those decisions belong to the evaluator or regulator.
          </InfoNote>
        </div>
      </div>
    </Page>
  );
}
