import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight, Briefcase, Building2, CheckCircle2, ClipboardList, FileText, HandHeart, Lock,
  ShieldCheck, UserCog, Users,
} from 'lucide-react';
import { useApiQuery, useApiMutation } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Select, Tabs, useToast } from '../../components/ui';
import { caseStatusTone, formatDate, relativeTime, titleCase } from '../../lib/format';
import { useSession } from '../../lib/session';

const PERSONAS = [
  { persona: 'professional', label: 'Authorized Professional', desc: 'Review assigned cases, client documents and shared notes.', icon: Briefcase },
  { persona: 'case_worker', label: 'Nonprofit Case Worker', desc: 'Manage referrals, beneficiaries and community events.', icon: HandHeart },
  { persona: 'recruiter', label: 'Recruiter / Employer', desc: 'See only applications a candidate explicitly shared.', icon: Building2 },
];

export default function Portal() {
  const { user, loginDemo, meta } = useSession();
  const navigate = useNavigate();
  const { push } = useToast();
  const role = user?.role ?? '';
  const canProfessional = ['professional', 'org_admin', 'platform_admin'].includes(role);
  const canNonprofit = ['case_worker', 'org_admin', 'platform_admin'].includes(role);
  const canRecruiter = ['recruiter', 'org_admin', 'platform_admin'].includes(role);

  const professional = useApiQuery<any>(['portal-professional'], '/portal/professional', undefined, { enabled: canProfessional });
  const nonprofit = useApiQuery<any>(['portal-nonprofit'], '/portal/nonprofit', undefined, { enabled: canNonprofit });
  const recruiter = useApiQuery<any>(['portal-recruiter'], '/portal/recruiter', undefined, { enabled: canRecruiter });
  const updateApp = useApiMutation('PATCH', (v: any) => `/portal/recruiter/applications/${v.id}`, [['portal-recruiter']]);

  const tabs = useMemo(() => {
    const t: Array<{ key: string; label: string; count?: number }> = [];
    if (canProfessional) t.push({ key: 'professional', label: 'Professional', count: professional.data?.cases?.length });
    if (canNonprofit) t.push({ key: 'nonprofit', label: 'Nonprofit', count: nonprofit.data?.referrals?.length });
    if (canRecruiter) t.push({ key: 'recruiter', label: 'Recruiter', count: recruiter.data?.applications?.length });
    return t;
  }, [canProfessional, canNonprofit, canRecruiter, professional.data, nonprofit.data, recruiter.data]);
  const [tab, setTab] = useState('');
  useEffect(() => { if (!tab && tabs[0]) setTab(tabs[0].key); }, [tab, tabs]);

  if (!user) return null;

  if (tabs.length === 0) {
    return (
      <Page>
        <PageHeader eyebrow="Control · Portal" title="Role-based portals" description="This workspace belongs to an immigrant account. Switch to a staff persona to inspect the scoped portals." />
        <InfoNote tone="neutral" icon={<Lock className="h-3.5 w-3.5" />} title="Server-side isolation">
          Each portal endpoint enforces its own role check and organization scope on the server. Switching personas creates a new session — the UI is not
          the security boundary.
        </InfoNote>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {PERSONAS.map((p) => (
            <Card key={p.persona} className="flex flex-col p-4">
              <span className="w-fit rounded-lg border border-accent/30 bg-accent/10 p-2 text-accent"><p.icon className="h-4 w-4" /></span>
              <h3 className="mt-2 text-sm font-semibold text-ink">{p.label}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{p.desc}</p>
              <p className="mt-1.5 text-2xs text-ink-faint">{meta?.demoAccounts.find((a) => a.persona === p.persona)?.email}</p>
              <Button
                size="sm" variant="outline" className="mt-3"
                onClick={() => loginDemo(p.persona).then(() => { push({ title: 'Persona switched', description: p.label, tone: 'success' }); navigate('/app/portal'); })}
              >
                Enter portal
              </Button>
            </Card>
          ))}
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        eyebrow={`Control · Portal · ${titleCase(role)}`}
        title="Organization portal"
        description="Scoped views for professionals, nonprofits and recruiters. Access is enforced by the API, not by hiding buttons."
      />

      <InfoNote tone="neutral" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Scope">
        Professional views include only assigned or org-shared cases. Nonprofit views are limited to your organization. Recruiter views show only
        applications with explicit candidate consent, and contact details are withheld by design.
      </InfoNote>

      <Tabs className="mb-3 mt-4" value={tab} onChange={setTab} tabs={tabs} />

      {tab === 'professional' ? (
        professional.isLoading ? <LoadingPane /> : professional.error ? <ErrorPane error={professional.error} onRetry={() => professional.refetch()} /> : (
          <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
            <Card>
              <CardHeader title="Assigned & shared cases" subtitle={`${professional.data?.pendingNotes ?? 0} shared client notes`} icon={<Briefcase className="h-4 w-4" />} />
              {professional.data?.cases?.length === 0 ? <div className="p-4"><EmptyState title="No cases assigned" /></div> : (
                <ul className="divide-y divide-line/50">
                  {professional.data?.cases?.map((c: any) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[0.8125rem] font-medium text-ink">{c.title}</p>
                          <Badge tone={caseStatusTone(c.status)}>{titleCase(c.status)}</Badge>
                        </div>
                        <p className="mt-0.5 text-2xs text-ink-faint">{c.client_name} · {c.jurisdiction} · updated {relativeTime(c.updated_at)}</p>
                      </div>
                      <div className="text-right">
                        <p className="mono text-xs text-ink-dim">{c.readiness}% ready</p>
                        <p className="text-2xs text-ink-faint">{c.missing} missing</p>
                      </div>
                      <Button size="sm" variant="outline" onClick={() => navigate(`/app/cases/${c.id}`)}>Open</Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <CardHeader title="Clients" subtitle="Documents visible within your assignment" icon={<Users className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {professional.data?.clients?.map((c: any) => (
                  <li key={c.id} className="px-4 py-3">
                    <p className="text-xs font-medium text-ink">{c.full_name}</p>
                    <p className="text-2xs text-ink-faint">{c.email} · {c.language}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.documents?.slice(0, 4).map((doc: any) => (
                        <Badge key={doc.id} tone={doc.status === 'needs_review' ? 'warn' : 'neutral'}>{doc.category}</Badge>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )
      ) : null}

      {tab === 'nonprofit' ? (
        nonprofit.isLoading ? <LoadingPane /> : nonprofit.error ? <ErrorPane error={nonprofit.error} onRetry={() => nonprofit.refetch()} /> : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card className="p-3.5"><p className="label">Active referrals</p><p className="mt-1 text-2xl font-semibold text-ink">{nonprofit.data?.metrics?.activeReferrals ?? 0}</p></Card>
              <Card className="p-3.5"><p className="label">Pending</p><p className="mt-1 text-2xl font-semibold text-warn">{nonprofit.data?.metrics?.pendingReferrals ?? 0}</p></Card>
              <Card className="p-3.5"><p className="label">Beneficiaries</p><p className="mt-1 text-2xl font-semibold text-accent">{nonprofit.data?.metrics?.beneficiaries ?? 0}</p></Card>
            </div>
            <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
              <Card>
                <CardHeader title="Referrals" subtitle={nonprofit.data?.organization?.name} icon={<HandHeart className="h-4 w-4" />} />
                <ul className="divide-y divide-line/50">
                  {nonprofit.data?.referrals?.length === 0 ? <li className="p-4"><EmptyState title="No referrals" /></li> : nonprofit.data?.referrals?.map((r: any) => (
                    <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs font-medium text-ink">{r.client_name}</p>
                          <Badge tone={r.status === 'accepted' ? 'success' : r.status === 'awaiting_approval' ? 'warn' : r.status === 'declined' ? 'danger' : 'neutral'}>{titleCase(r.status)}</Badge>
                        </div>
                        <p className="mt-0.5 text-2xs text-ink-faint">{r.service_name} · {relativeTime(r.created_at)}</p>
                        {r.note ? <p className="mt-1 text-2xs text-ink-muted">{r.note}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              <div className="space-y-4">
                <Card>
                  <CardHeader title="Beneficiaries" icon={<Users className="h-4 w-4" />} />
                  <ul className="divide-y divide-line/50">
                    {nonprofit.data?.beneficiaries?.map((b: any) => (
                      <li key={b.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                        <div>
                          <p className="text-xs font-medium text-ink">{b.full_name}</p>
                          <p className="text-2xs text-ink-faint">{b.email} · {b.language}</p>
                        </div>
                        <Badge tone="neutral">{b.referrals} referral{b.referrals === 1 ? '' : 's'}</Badge>
                      </li>
                    ))}
                  </ul>
                </Card>
                <Card>
                  <CardHeader title="Services & events" icon={<ClipboardList className="h-4 w-4" />} />
                  <ul className="divide-y divide-line/50">
                    {nonprofit.data?.services?.map((s: any) => (
                      <li key={s.id} className="px-4 py-2.5">
                        <p className="text-xs text-ink-dim">{s.name}</p>
                        <p className="text-2xs text-ink-faint">{titleCase(s.category)} · {s.languages}</p>
                      </li>
                    ))}
                    {nonprofit.data?.events?.map((e: any) => (
                      <li key={e.id} className="px-4 py-2.5">
                        <p className="text-xs text-ink-dim">{e.title}</p>
                        <p className="text-2xs text-ink-faint">{formatDate(e.starts_at)} · {e.registered}/{e.capacity} registered</p>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          </div>
        )
      ) : null}

      {tab === 'recruiter' ? (
        recruiter.isLoading ? <LoadingPane /> : recruiter.error ? <ErrorPane error={recruiter.error} onRetry={() => recruiter.refetch()} /> : (
          <div className="space-y-4">
            <InfoNote tone="warn" icon={<Lock className="h-3.5 w-3.5" />} title="Consent-only view">
              {recruiter.data?.consentPolicy}
            </InfoNote>
            <Card>
              <CardHeader title="Shared applications" subtitle={recruiter.data?.organization?.name} icon={<Building2 className="h-4 w-4" />} />
              {recruiter.data?.applications?.length === 0 ? <div className="p-4"><EmptyState title="No shared applications" description="Candidates must explicitly share their profile before it appears here." /></div> : (
                <ul className="divide-y divide-line/50">
                  {recruiter.data?.applications?.map((a: any) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[0.8125rem] font-medium text-ink">{a.candidate?.name}</p>
                          <Badge tone={a.status === 'OFFER_RECEIVED' ? 'success' : a.status === 'INTERVIEW' ? 'accent' : a.status === 'REJECTED' ? 'danger' : 'neutral'}>{titleCase(a.status)}</Badge>
                        </div>
                        <p className="mt-0.5 text-2xs text-ink-faint">{a.job_title} · {a.employer} · consent {a.consent_at ? formatDate(a.consent_at) : 'not recorded'}</p>
                        <p className="mt-0.5 text-2xs text-ink-muted">{a.candidate?.email}</p>
                      </div>
                      <Select
                        value={a.status}
                        onChange={(e) => updateApp.mutate({ id: a.id, status: e.target.value } as any, {
                          onSuccess: () => push({ title: 'Stage updated', description: 'The candidate is notified in-app.', tone: 'success' }),
                          onError: (err) => push({ title: 'Update failed', description: err.message, tone: 'danger' }),
                        })}
                        className="w-44"
                        aria-label={`Stage for ${a.candidate?.name}`}
                      >
                        {['SCREENING', 'INTERVIEW', 'OFFER_RECEIVED', 'REJECTED'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
                      </Select>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <CardHeader title="Your demo listings" icon={<Briefcase className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {recruiter.data?.jobs?.map((j: any) => (
                  <li key={j.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                    <div>
                      <p className="text-xs text-ink-dim">{j.title}</p>
                      <p className="text-2xs text-ink-faint">{j.location} · {j.employment_type}</p>
                    </div>
                    <Badge tone="warn">synthetic</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-2xs text-ink-faint">Switch persona:</span>
        {meta?.demoAccounts.filter((a) => ['professional', 'case_worker', 'recruiter', 'org_admin', 'platform_admin'].includes(a.persona)).map((a) => (
          <Button key={a.persona} size="sm" variant="ghost" icon={<UserCog className="h-3 w-3" />} onClick={() => loginDemo(a.persona).then(() => { push({ title: 'Persona switched', description: a.label, tone: 'success' }); navigate('/app/portal'); })}>
            {a.label.split(' — ')[0]}
          </Button>
        ))}
      </div>
    </Page>
  );
}
