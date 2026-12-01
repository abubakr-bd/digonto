import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowUpRight, CalendarClock, CheckCircle2, Circle, Clock, FileText, FolderOpen,
  MessageSquare, Plus, Send, ShieldCheck, Sparkles, UserRound, XCircle,
} from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote, KeyValue } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Progress, Select, Tabs, Textarea, useToast } from '../../components/ui';
import { caseStatusTone, cn, formatDate, formatDateTime, relativeTime, titleCase } from '../../lib/format';

const STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'WAITING_FOR_DOCUMENTS', 'READY_FOR_REVIEW', 'SUBMITTED', 'UNDER_REVIEW', 'ACTION_REQUIRED', 'COMPLETED', 'ON_HOLD'];

export default function CaseDetail() {
  const { id } = useParams();
  const { push } = useToast();
  const detail = useApiQuery<any>(['case', id], `/cases/${id}`);
  const [tab, setTab] = useState('checklist');
  const [note, setNote] = useState('');
  const [internal, setInternal] = useState(false);

  const patchCase = useApiMutation('PATCH', (v: any) => `/cases/${v.id}`, [['case', id], ['cases'], ['overview']]);
  const patchChecklist = useApiMutation('PATCH', (v: any) => `/cases/${v.caseId}/checklist/${v.itemId}`, [['case', id], ['cases'], ['overview']]);
  const addNote = useApiMutation('POST', (v: any) => `/cases/${v.caseId}/notes`, [['case', id], ['cases']]);

  if (detail.isLoading) return <Page><LoadingPane /></Page>;
  if (detail.error) return <Page><ErrorPane error={detail.error} onRetry={() => detail.refetch()} /></Page>;
  const d = detail.data;
  const c = d.case;

  return (
    <Page>
      <Link to="/app/cases" className="mb-3 inline-flex items-center gap-1 text-2xs text-ink-muted hover:text-accent">
        <ArrowLeft className="h-3 w-3" /> All cases
      </Link>

      <PageHeader
        eyebrow={`Case · ${c.jurisdiction}${c.reference ? ` · ${c.reference}` : ''}`}
        title={c.title}
        description={c.notes || 'No case summary recorded.'}
        actions={
          <>
            <Button size="sm" variant="outline" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto(`Summarize the status of my case "${c.title}" and what is missing.`, true)}>
              Ask about this case
            </Button>
            {d.permissions.canWrite ? (
              <Select
                value={c.status}
                onChange={(e) => patchCase.mutate({ id: c.id, status: e.target.value }, { onSuccess: () => push({ title: 'Case status updated', tone: 'success' }) })}
                aria-label="Change case status"
                className="w-48"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{titleCase(s)}</option>
                ))}
              </Select>
            ) : (
              <Badge tone={caseStatusTone(c.status)}>{titleCase(c.status)}</Badge>
            )}
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <Card className="mb-4 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="min-w-[10rem] flex-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">Document readiness</span>
                  <span className="mono text-ink-dim">{c.readiness}%</span>
                </div>
                <Progress value={c.readiness} className="mt-1.5" tone={c.readiness > 70 ? 'ok' : c.readiness > 40 ? 'accent' : 'warn'} />
              </div>
              <div className="flex gap-4 text-xs">
                <div>
                  <p className="text-2xs text-ink-faint">Checklist</p>
                  <p className="mono text-ink-dim">{d.checklist.filter((i: any) => i.status !== 'missing').length}/{d.checklist.length}</p>
                </div>
                <div>
                  <p className="text-2xs text-ink-faint">Documents</p>
                  <p className="mono text-ink-dim">{d.documents.length}</p>
                </div>
                <div>
                  <p className="text-2xs text-ink-faint">Open tasks</p>
                  <p className="mono text-ink-dim">{d.tasks.filter((t: any) => t.status !== 'done').length}</p>
                </div>
              </div>
            </div>
          </Card>

          <Tabs
            tabs={[
              { key: 'checklist', label: 'Checklist', count: d.checklist.length },
              { key: 'documents', label: 'Documents', count: d.documents.length },
              { key: 'notes', label: 'Notes', count: d.notes.length },
              { key: 'timeline', label: 'Timeline', count: d.timeline.length },
              { key: 'tasks', label: 'Tasks', count: d.tasks.length },
            ]}
            value={tab}
            onChange={setTab}
            className="mb-3"
          />

          {tab === 'checklist' ? (
            <Card>
              <ul className="divide-y divide-line/50">
                {d.checklist.length === 0 ? (
                  <li className="p-4"><EmptyState title="No checklist items" description="Checklists come from the verified template for the case category." /></li>
                ) : (
                  d.checklist.map((item: any) => (
                    <li key={item.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                      <span className="mt-0.5 shrink-0">
                        {item.status === 'verified' ? (
                          <CheckCircle2 className="h-4 w-4 text-ok" />
                        ) : item.status === 'uploaded' ? (
                          <Clock className="h-4 w-4 text-accent" />
                        ) : item.status === 'not_applicable' ? (
                          <XCircle className="h-4 w-4 text-ink-faint" />
                        ) : (
                          <Circle className="h-4 w-4 text-warn" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.8125rem] text-ink-dim">{item.item}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-2xs text-ink-faint">
                          <Badge tone="neutral">{item.category}</Badge>
                          {item.required ? <span className="text-warn">required</span> : <span>optional</span>}
                          {item.note ? <span className="truncate">· {item.note}</span> : null}
                        </div>
                      </div>
                      {item.document_id ? (
                        <Link to={`/app/documents/${item.document_id}`} className="inline-flex items-center gap-1 text-2xs text-accent hover:underline">
                          <FileText className="h-3 w-3" /> file
                        </Link>
                      ) : null}
                      {d.permissions.canWrite ? (
                        <Select
                          value={item.status}
                          onChange={(e) => patchChecklist.mutate({ caseId: c.id, itemId: item.id, status: e.target.value })}
                          aria-label={`Status for ${item.item}`}
                          className="h-7 w-32 text-2xs"
                        >
                          <option value="missing">Missing</option>
                          <option value="uploaded">Uploaded</option>
                          <option value="verified">Verified</option>
                          <option value="not_applicable">N/A</option>
                        </Select>
                      ) : (
                        <Badge tone={item.status === 'verified' ? 'success' : item.status === 'missing' ? 'warn' : 'info'}>{titleCase(item.status)}</Badge>
                      )}
                    </li>
                  ))
                )}
              </ul>
              <div className="border-t border-line/60 p-2">
                <Link to={`/app/documents?case=${c.id}`}>
                  <Button size="sm" variant="ghost" icon={<Plus className="h-3.5 w-3.5" />}>Upload a document for this case</Button>
                </Link>
              </div>
            </Card>
          ) : null}

          {tab === 'documents' ? (
            <Card>
              {d.documents.length === 0 ? (
                <div className="p-4"><EmptyState title="No documents linked" description="Upload a document and link it to this case." /></div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {d.documents.map((doc: any) => (
                    <li key={doc.id}>
                      <Link to={`/app/documents/${doc.id}`} className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-navy-800/50">
                        <FileText className="h-4 w-4 shrink-0 text-ink-faint" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.8125rem] text-ink-dim">{doc.title}</p>
                          <p className="text-2xs text-ink-faint">{titleCase(doc.category)} · {formatDate(doc.uploaded_at)}</p>
                        </div>
                        {doc.status === 'needs_review' ? <Badge tone="warn">review</Badge> : null}
                        <ArrowUpRight className="h-3.5 w-3.5 text-ink-faint" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {tab === 'notes' ? (
            <Card>
              <CardHeader title="Case notes" subtitle={d.permissions.canSeeInternalNotes ? 'Internal notes are only visible to staff.' : 'Notes are shared with your case team.'} icon={<MessageSquare className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.notes.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-ink-muted">No notes yet.</li>
                ) : (
                  d.notes.map((n: any) => (
                    <li key={n.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-2xs font-medium text-ink-dim">{n.author_name}</span>
                          <Badge tone="neutral">{titleCase(n.author_role)}</Badge>
                          {n.visibility === 'internal' ? <Badge tone="warn">internal</Badge> : null}
                        </div>
                        <span className="text-2xs text-ink-faint">{relativeTime(n.created_at)}</span>
                      </div>
                      <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-muted">{n.body}</p>
                    </li>
                  ))
                )}
              </ul>
              {d.permissions.canWrite ? (
                <div className="border-t border-line/60 p-3">
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the case file…" maxLength={4000} rows={3} />
                  <div className="mt-2 flex items-center justify-between">
                    {d.permissions.canSeeInternalNotes ? (
                      <label className="flex items-center gap-1.5 text-2xs text-ink-muted">
                        <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="h-3.5 w-3.5" />
                        Internal only (not visible to the client)
                      </label>
                    ) : <span />}
                    <Button
                      size="sm"
                      variant="primary"
                      loading={addNote.isPending}
                      disabled={note.trim().length === 0}
                      icon={<Send className="h-3 w-3" />}
                      onClick={() =>
                        addNote.mutate({ caseId: c.id, body: note, visibility: internal ? 'internal' : 'shared' }, {
                          onSuccess: () => {
                            setNote('');
                            push({ title: 'Note added', tone: 'success' });
                          },
                          onError: (e) => push({ title: 'Could not add note', description: e.message, tone: 'danger' }),
                        })
                      }
                    >
                      Add note
                    </Button>
                  </div>
                </div>
              ) : null}
            </Card>
          ) : null}

          {tab === 'timeline' ? (
            <Card>
              <ol className="relative px-4 py-3">
                {d.timeline.map((t: any, i: number) => (
                  <li key={t.id} className="relative flex gap-3 pb-4 last:pb-0">
                    <div className="relative flex flex-col items-center">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent/70" />
                      {i < d.timeline.length - 1 ? <span className="mt-1 w-px flex-1 bg-line" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mono text-2xs text-accent-light">{t.action}</span>
                        <span className="text-2xs text-ink-faint">{formatDateTime(t.created_at)}</span>
                      </div>
                      <p className="text-xs text-ink-muted">{t.detail}</p>
                      {t.actor_name ? <p className="text-2xs text-ink-faint">by {t.actor_name}</p> : null}
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          ) : null}

          {tab === 'tasks' ? (
            <Card>
              {d.tasks.length === 0 ? (
                <div className="p-4"><EmptyState title="No tasks for this case" description="Tasks created by workflows appear here." /></div>
              ) : (
                <ul className="divide-y divide-line/50">
                  {d.tasks.map((t: any) => (
                    <li key={t.id} className="flex items-center gap-2 px-4 py-2.5">
                      {t.status === 'done' ? <CheckCircle2 className="h-4 w-4 text-ok" /> : <Circle className="h-4 w-4 text-ink-faint" />}
                      <span className={cn('flex-1 text-[0.8125rem]', t.status === 'done' ? 'text-ink-faint line-through' : 'text-ink-dim')}>{t.title}</span>
                      <span className="text-2xs text-ink-faint">{t.due_at ? formatDate(t.due_at, { year: undefined }) : '—'}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="border-t border-line/60 p-2">
                <Link to="/app/journey"><Button size="sm" variant="ghost">Manage tasks in Journey</Button></Link>
              </div>
            </Card>
          ) : null}
        </div>

        <div className="space-y-3">
          <Card>
            <CardHeader title="Case details" icon={<FolderOpen className="h-4 w-4" />} />
            <dl className="px-4 py-2">
              <KeyValue label="Status" value={<Badge tone={caseStatusTone(c.status)}>{titleCase(c.status)}</Badge>} />
              <KeyValue label="Category" value={titleCase(c.category)} />
              <KeyValue label="Jurisdiction" value={c.jurisdiction} />
              <KeyValue label="Reference" value={c.reference ?? '—'} />
              <KeyValue label="Opened" value={formatDate(c.opened_at)} />
              <KeyValue label="Target" value={formatDate(c.target_date)} />
              <KeyValue label="Updated" value={relativeTime(c.updated_at)} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Assigned professional" icon={<UserRound className="h-4 w-4" />} />
            <div className="p-4">
              {d.professional ? (
                <div>
                  <p className="text-[0.8125rem] font-medium text-ink">{d.professional.full_name}</p>
                  <p className="text-2xs text-ink-faint">{d.professional.email}</p>
                  <Badge tone="accent" className="mt-1.5">Authorized Professional</Badge>
                  <p className="mt-2 text-2xs leading-relaxed text-ink-muted">
                    Assigned professionals can read and update only the cases assigned to them. Case-specific legal questions should go to them directly.
                  </p>
                </div>
              ) : (
                <p className="text-xs text-ink-muted">No professional is assigned. You can continue to organise the case yourself, or request a referral from the Community page.</p>
              )}
            </div>
          </Card>

          <InfoNote tone="neutral" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Access log">
            Every open of this case is written to the audit trail with actor, role and timestamp. You can review your own entries on the Audit page.
          </InfoNote>

          {c.status === 'READY_FOR_REVIEW' ? (
            <InfoNote tone="warn" icon={<CalendarClock className="h-3.5 w-3.5" />} title="Ready for review">
              Submission is an irreversible external action. Digonto requires explicit human approval and never submits on your behalf.
            </InfoNote>
          ) : null}
        </div>
      </div>
    </Page>
  );
}
