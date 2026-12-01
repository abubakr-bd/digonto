import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight, Briefcase, Building2, CheckCircle2, GraduationCap, MapPin, Plus, Save, Search,
  Sparkles, TrendingUp, Wifi,
} from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import {
  Badge, Button, Card, CardHeader, EmptyState, Field, Input, Select, Tabs, Textarea, useToast,
} from '../../components/ui';
import { applicationStatusTone, formatDate, relativeTime, titleCase } from '../../lib/format';

const APP_STATUS = ['SAVED', 'APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER_RECEIVED', 'REJECTED', 'WITHDRAWN'];

export default function Career() {
  const { push } = useToast();
  const career = useApiQuery<any>(['career'], '/career');
  const jobs = useApiQuery<any[]>(['jobs'], '/jobs');
  const [tab, setTab] = useState('profile');
  const [search, setSearch] = useState('');
  const [skill, setSkill] = useState('');
  const [form, setForm] = useState<any>(null);

  const saveProfile = useApiMutation('PATCH', () => '/career', [['career']]);
  const addSkill = useApiMutation('POST', () => '/skills', [['career']]);
  const saveJob = useApiMutation('POST', (v: any) => `/jobs/${v.id}/save`, [['career'], ['jobs'], ['approvals'], ['overview']]);
  const updateApp = useApiMutation('PATCH', (v: any) => `/applications/${v.id}`, [['career'], ['overview']]);

  if (career.isLoading) return <Page><LoadingPane /></Page>;
  if (career.error) return <Page><ErrorPane error={career.error} onRetry={() => career.refetch()} /></Page>;

  const d = career.data;
  const p = form ?? {
    headline: d.profile?.headline ?? '',
    summary: d.profile?.summary ?? '',
    targetRole: d.profile?.target_role ?? '',
    targetCountry: d.profile?.target_country ?? 'CA',
    yearsExperience: d.profile?.years_experience ?? 0,
    availability: d.profile?.availability ?? '',
  };
  const set = (k: string, v: any) => setForm({ ...p, [k]: v });
  const applied = d.applications.filter((a: any) => a.status !== 'SAVED');
  const interviews = d.applications.filter((a: any) => ['INTERVIEW', 'OFFER_RECEIVED'].includes(a.status));
  const filteredJobs = (jobs.data ?? []).filter((j: any) =>
    !search || `${j.title} ${j.employer} ${j.location}`.toLowerCase().includes(search.toLowerCase()),
  );
  const savedJobIds = new Set(d.applications.map((a: any) => a.job_id));

  return (
    <Page>
      <PageHeader
        eyebrow="Growth · Career"
        title="Career workspace"
        description="A truthful CV, target roles, tracked applications and synthetic practice listings. Agents can propose edits — only you can approve them."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('Improve my CV', true)}>Improve my CV</Button>
            <Button variant="primary" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('Help me prepare for an interview', true)}>Interview prep</Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-3.5"><p className="label">Applications</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.applications.length}</p><p className="mt-0.5 text-xs text-ink-muted">{applied.length} beyond saved</p></Card>
        <Card className="p-3.5"><p className="label">Interviews</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{interviews.length}</p><p className="mt-0.5 text-xs text-ink-muted">Tracked, not predicted</p></Card>
        <Card className="p-3.5"><p className="label">Skills mapped</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.skills.length}</p><p className="mt-0.5 text-xs text-ink-muted">{d.skills.filter((s: any) => s.verified).length} verified</p></Card>
        <Card className="p-3.5"><p className="label">Experience</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.profile?.years_experience ?? 0}y</p><p className="mt-0.5 text-xs text-ink-muted">Self-reported</p></Card>
      </div>

      <InfoNote tone="warn" title="Synthetic listings">
        Every job below is a fictional demo record, labelled in the UI and the database. Nothing here is a live vacancy and no application is sent to an employer.
      </InfoNote>

      <Tabs
        className="mb-3 mt-4"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'profile', label: 'Profile & history' },
          { key: 'jobs', label: 'Opportunities', count: filteredJobs.length },
          { key: 'applications', label: 'Applications', count: d.applications.length },
          { key: 'skills', label: 'Skills', count: d.skills.length },
        ]}
      />

      {tab === 'profile' ? (
        <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardHeader title="Career profile" subtitle="This is the text agents may propose edits to. Changes apply only after you save or approve." icon={<Briefcase className="h-4 w-4" />} />
            <div className="space-y-3 p-4">
              <Field label="Headline">
                <Input value={p.headline} onChange={(e) => set('headline', e.target.value)} maxLength={160} />
              </Field>
              <Field label="Summary" hint="Be specific and truthful. Do not add experience you cannot evidence.">
                <Textarea value={p.summary} onChange={(e) => set('summary', e.target.value)} maxLength={2000} className="min-h-[130px]" />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Target role"><Input value={p.targetRole} onChange={(e) => set('targetRole', e.target.value)} maxLength={120} /></Field>
                <Field label="Target country"><Input value={p.targetCountry} onChange={(e) => set('targetCountry', e.target.value.toUpperCase())} maxLength={2} /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Years of experience"><Input type="number" min={0} max={60} value={p.yearsExperience} onChange={(e) => set('yearsExperience', Number(e.target.value))} /></Field>
                <Field label="Availability"><Input value={p.availability} onChange={(e) => set('availability', e.target.value)} maxLength={120} /></Field>
              </div>
              <Button
                variant="primary" size="sm" icon={<Save className="h-3.5 w-3.5" />} loading={saveProfile.isPending}
                onClick={() => saveProfile.mutate(p as any, {
                  onSuccess: () => { push({ title: 'Career profile saved', tone: 'success' }); setForm(null); },
                  onError: (e) => push({ title: 'Save failed', description: e.message, tone: 'danger' }),
                })}
              >
                Save profile
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            <Card>
              <CardHeader title="Employment history" icon={<Building2 className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.employment.length === 0 ? <li className="p-4"><EmptyState title="No history recorded" /></li> : d.employment.map((e: any) => (
                  <li key={e.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[0.8125rem] font-medium text-ink">{e.title}</p>
                        <p className="text-2xs text-ink-muted">{e.employer} · {e.country}</p>
                      </div>
                      {e.current ? <Badge tone="success">current</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-2xs text-ink-faint">{formatDate(e.start_date)} — {e.current ? 'present' : formatDate(e.end_date)}</p>
                    {e.description ? <p className="mt-1 text-xs leading-relaxed text-ink-dim">{e.description}</p> : null}
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <CardHeader title="Education" icon={<GraduationCap className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.education.map((e: any) => (
                  <li key={e.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                    <div>
                      <p className="text-xs font-medium text-ink">{e.qualification}</p>
                      <p className="text-2xs text-ink-faint">{e.institution} · {e.country} · {e.graduation_year}</p>
                    </div>
                    <Badge tone={e.verified ? 'success' : 'neutral'}>{e.verified ? 'verified' : 'self-reported'}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'jobs' ? (
        <div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[12rem] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search role, employer or city" className="pl-8" aria-label="Search opportunities" />
            </div>
            <span className="ml-auto text-2xs text-ink-faint">{filteredJobs.length} synthetic listing{filteredJobs.length === 1 ? '' : 's'}</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {filteredJobs.map((j: any) => {
              const saved = savedJobIds.has(j.id);
              return (
                <Card key={j.id} className="flex flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="warn">synthetic</Badge>
                        {j.remote ? <Badge tone="accent"><Wifi className="h-2.5 w-2.5" /> remote</Badge> : null}
                        <Badge tone="neutral">{titleCase(j.employment_type)}</Badge>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-ink">{j.title}</h3>
                      <p className="text-2xs text-ink-muted">{j.employer}</p>
                    </div>
                    <div className="text-right">
                      <p className="mono text-xs text-ink-dim">{j.currency} {Math.round(j.salary_min / 1000)}k–{Math.round(j.salary_max / 1000)}k</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-2xs text-ink-faint"><MapPin className="h-2.5 w-2.5" /> {j.location}</p>
                    </div>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink-muted">{j.description}</p>
                  {j.requirements ? <p className="mt-1.5 line-clamp-2 text-2xs leading-relaxed text-ink-faint">Requirements: {j.requirements}</p> : null}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span className="text-2xs text-ink-faint">Closes {formatDate(j.closes_at)} · posted {relativeTime(j.posted_at)}</span>
                    <Button
                      size="sm" variant={saved ? 'subtle' : 'outline'} disabled={saved} loading={saveJob.isPending && (saveJob.variables as any)?.id === j.id}
                      onClick={() => saveJob.mutate({ id: j.id }, {
                        onSuccess: (res: any) => push({
                          title: saved ? 'Already saved' : 'Saved to applications',
                          description: res?.workflow?.status === 'awaiting_approval' ? 'The CV-edit workflow is waiting for your approval.' : 'A workflow analysed the role against your profile.',
                          tone: 'success',
                        }),
                        onError: (e) => push({ title: 'Could not save', description: e.message, tone: 'danger' }),
                      })}
                    >
                      {saved ? 'Saved' : 'Save & analyse'}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {tab === 'applications' ? (
        <Card>
          <CardHeader title="Tracked applications" subtitle="Statuses are what you or a consented recruiter recorded — not a prediction." icon={<TrendingUp className="h-4 w-4" />} />
          {d.applications.length === 0 ? <div className="p-4"><EmptyState title="No applications tracked" description="Save a listing to start tracking." /></div> : (
            <ul className="divide-y divide-line/50">
              {d.applications.map((a: any) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[0.8125rem] font-medium text-ink">{a.job_title}</p>
                      <Badge tone={applicationStatusTone(a.status)}>{titleCase(a.status)}</Badge>
                      {a.is_synthetic ? <Badge tone="neutral">synthetic role</Badge> : null}
                    </div>
                    <p className="mt-0.5 text-2xs text-ink-faint">{a.employer} · {a.location} · match signal {a.match_score ?? '—'}% · updated {relativeTime(a.updated_at)}</p>
                    {a.notes ? <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{a.notes}</p> : null}
                  </div>
                  <Select
                    value={a.status}
                    onChange={(e) => updateApp.mutate({ id: a.id, status: e.target.value } as any, {
                      onSuccess: () => push({ title: 'Application updated', tone: 'success' }),
                      onError: (err) => push({ title: 'Update failed', description: err.message, tone: 'danger' }),
                    })}
                    className="w-44"
                    aria-label={`Status for ${a.job_title}`}
                  >
                    {APP_STATUS.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                  </Select>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {tab === 'skills' ? (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardHeader title="Skills" subtitle="Verified means an employer or certificate source recorded it; self-reported is labelled." icon={<CheckCircle2 className="h-4 w-4" />} />
            <ul className="divide-y divide-line/50">
              {d.skills.map((s: any) => (
                <li key={s.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div>
                    <p className="text-xs font-medium text-ink">{s.name}</p>
                    <p className="text-2xs text-ink-faint">{titleCase(s.level)} · source: {s.source}</p>
                  </div>
                  <Badge tone={s.verified ? 'success' : 'neutral'}>{s.verified ? 'verified' : 'self-reported'}</Badge>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Add a skill" />
            <div className="space-y-3 p-4">
              <Field label="Skill name">
                <Input value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="e.g. Financial modelling" maxLength={80} />
              </Field>
              <Button
                size="sm" variant="primary" icon={<Plus className="h-3.5 w-3.5" />} disabled={skill.trim().length < 1} loading={addSkill.isPending}
                onClick={() => addSkill.mutate({ name: skill, level: 'intermediate' } as any, {
                  onSuccess: () => { setSkill(''); push({ title: 'Skill added', tone: 'success' }); },
                  onError: (e) => push({ title: 'Could not add skill', description: e.message, tone: 'danger' }),
                })}
              >
                Add skill
              </Button>
              <InfoNote tone="neutral" title="No inflation">
                Digonto never invents experience. Skills you add are marked self-reported until a verifiable source is attached.
              </InfoNote>
            </div>
          </Card>
        </div>
      ) : null}

      <div className="mt-4">
        <InfoNote tone="neutral" icon={<ArrowUpRight className="h-3.5 w-3.5" />} title="What happens when you save a job">
          The job-saved workflow analyses the description, compares it with your profile, proposes CV edits and halts at an approval gate. Nothing is
          submitted, sent or changed until you approve it. See <Link to="/app/automations" className="text-accent hover:underline">Automations</Link>.
        </InfoNote>
      </div>
    </Page>
  );
}
