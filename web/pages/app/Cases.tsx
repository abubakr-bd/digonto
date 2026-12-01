import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FolderOpen, Plus, Search, ShieldCheck, UserRound } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Progress, Select, Textarea, useToast } from '../../components/ui';
import { caseStatusTone, cn, formatDate, relativeTime, titleCase } from '../../lib/format';
import { useSession } from '../../lib/session';

export default function Cases() {
  const { user } = useSession();
  const navigate = useNavigate();
  const { push } = useToast();
  const cases = useApiQuery<any[]>(['cases'], '/cases');
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ title: '', category: 'immigration', jurisdiction: 'CA', reference: '', targetDate: '', notes: '' });
  const createCase = useApiMutation('POST', () => '/cases', [['cases'], ['overview']]);

  const isStaff = user && ['professional', 'case_worker', 'org_admin'].includes(user.role);

  if (cases.isLoading) return <Page><LoadingPane /></Page>;
  if (cases.error) return <Page><ErrorPane error={cases.error} onRetry={() => cases.refetch()} /></Page>;

  const rows = (cases.data ?? []).filter((c: any) => {
    if (filter !== 'all' && c.status !== filter) return false;
    if (search && !`${c.title} ${c.reference ?? ''} ${c.client_name ?? ''}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <Page>
      <PageHeader
        eyebrow={isStaff ? 'Case workspace' : 'Cases'}
        title={isStaff ? 'Assigned & shared cases' : 'Your immigration cases'}
        description={
          isStaff
            ? 'You only see cases assigned to you or explicitly shared with your organization. Access is enforced server-side.'
            : 'Each case has a category, jurisdiction, checklist, timeline and reminders. Digonto organises — it does not give legal advice.'
        }
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => askDigonto('Which documents are missing?', true)}>Ask: what is missing?</Button>
            {!isStaff ? (
              <Button variant="primary" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>
                New case
              </Button>
            ) : null}
          </>
        }
      />

      {!isStaff ? (
        <div className="mb-4">
          <InfoNote tone="neutral" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Legal safeguard">
            Digonto is not a law firm and does not provide legal representation. Status values, checklists and deadlines are organisational tools.
            Requirements must be confirmed with the official authority and case-specific questions referred to a licensed professional.
          </InfoNote>
        </div>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search cases or references" className="pl-8" aria-label="Search cases" />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-44" aria-label="Filter by status">
          <option value="all">All statuses</option>
          {['NOT_STARTED', 'IN_PROGRESS', 'WAITING_FOR_DOCUMENTS', 'READY_FOR_REVIEW', 'SUBMITTED', 'UNDER_REVIEW', 'ACTION_REQUIRED', 'COMPLETED', 'ON_HOLD'].map((s) => (
            <option key={s} value={s}>{titleCase(s)}</option>
          ))}
        </Select>
        <span className="ml-auto text-2xs text-ink-faint">{rows.length} case{rows.length === 1 ? '' : 's'}</span>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-5 w-5" />}
          title="No cases match"
          description="Adjust the filter, or create a case to start a checklist and timeline."
          action={!isStaff ? <Button size="sm" onClick={() => setOpen(true)}>Create a case</Button> : undefined}
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((c: any) => (
            <Card key={c.id} className="group flex flex-col p-4 transition-colors hover:border-accent/40">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={caseStatusTone(c.status)}>{titleCase(c.status)}</Badge>
                    <Badge tone="neutral">{c.jurisdiction}</Badge>
                    {c.reference ? <span className="mono text-2xs text-ink-faint">{c.reference}</span> : null}
                  </div>
                  <h3 className="mt-1.5 text-[0.9375rem] font-semibold leading-snug text-ink">{c.title}</h3>
                  <p className="mt-0.5 text-2xs text-ink-faint">
                    Opened {formatDate(c.opened_at)}
                    {c.target_date ? ` · target ${formatDate(c.target_date)}` : ''} · updated {relativeTime(c.updated_at)}
                  </p>
                </div>
              </div>

              {c.client_name ? (
                <p className="mt-2 inline-flex items-center gap-1 text-2xs text-ink-muted">
                  <UserRound className="h-3 w-3" /> Client: {c.client_name}
                </p>
              ) : null}

              <div className="mt-3">
                <div className="flex items-center justify-between text-2xs text-ink-muted">
                  <span>Document readiness</span>
                  <span className="mono">{c.readiness ?? 0}%</span>
                </div>
                <Progress value={c.readiness ?? 0} className="mt-1" tone={(c.readiness ?? 0) > 70 ? 'ok' : (c.readiness ?? 0) > 40 ? 'accent' : 'warn'} />
                <p className="mt-1 text-2xs text-ink-faint">
                  {c.checklistMissing ?? 0} required item{(c.checklistMissing ?? 0) === 1 ? '' : 's'} missing
                </p>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <Button size="sm" variant="outline" onClick={() => navigate(`/app/cases/${c.id}`)}>
                  Open case
                </Button>
                <Link to={`/app/documents?case=${c.id}`} className="text-2xs text-ink-faint hover:text-accent">
                  Documents
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Create a case"
        description="Creating a case runs the checklist workflow: verified template → document comparison → missing-document tasks → notification."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              loading={createCase.isPending}
              disabled={form.title.trim().length < 3}
              onClick={() =>
                createCase.mutate(form as any, {
                  onSuccess: (res: any) => {
                    setOpen(false);
                    setForm({ title: '', category: 'immigration', jurisdiction: 'CA', reference: '', targetDate: '', notes: '' });
                    push({
                      title: 'Case created',
                      description: res?.workflow ? `Workflow ${res.workflow.status.replace('_', ' ')}` : undefined,
                      tone: 'success',
                    });
                    navigate(`/app/cases/${res.id}`);
                  },
                  onError: (e) => push({ title: 'Could not create case', description: e.message, tone: 'danger' }),
                })
              }
            >
              Create case
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Case title" required>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Study permit — college application" maxLength={200} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {['immigration', 'credentials', 'employment', 'family', 'housing'].map((c) => (
                  <option key={c} value={c}>{titleCase(c)}</option>
                ))}
              </Select>
            </Field>
            <Field label="Jurisdiction" hint="Two-letter country code, e.g. CA, UK, US.">
              <Input value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value.toUpperCase() })} maxLength={2} />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Reference (optional)">
              <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} maxLength={80} />
            </Field>
            <Field label="Target date (optional)">
              <Input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={4000} />
          </Field>
        </div>
      </Modal>
    </Page>
  );
}
