import React, { useMemo, useState } from 'react';
import {
  Activity, BookOpen, Bot, Building2, CheckCircle2, Database, FileText, FolderOpen, Gavel,
  Link2, Lock, RefreshCw, Search, ShieldCheck, UserCog, Users, Workflow,
} from 'lucide-react';
import { useApiQuery, useApiMutation } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import {
  Badge, Button, Card, CardHeader, EmptyState, Input, KpiTile, Select, Table, Tabs, Td, Th, useToast,
} from '../../components/ui';
import { cn, formatDate, relativeTime, titleCase } from '../../lib/format';
import { useSession } from '../../lib/session';

const ROLE_OPTIONS = ['immigrant', 'professional', 'case_worker', 'recruiter', 'org_admin', 'platform_admin', 'demo'];

export default function AdminConsole() {
  const { user, loginDemo } = useSession();
  const { push } = useToast();
  const [tab, setTab] = useState('overview');
  const [auditQuery, setAuditQuery] = useState('');

  const isPlatform = user?.role === 'platform_admin';
  const canView = isPlatform || user?.role === 'org_admin';

  const overview = useApiQuery<any>(['admin-overview'], '/admin/overview', undefined, { enabled: canView });
  const users = useApiQuery<any[]>(['admin-users'], '/admin/users', undefined, { enabled: isPlatform });
  const audit = useApiQuery<any[]>(['admin-audit', auditQuery], '/admin/audit', { limit: '150', q: auditQuery || undefined }, { enabled: canView });
  const sources = useApiQuery<any[]>(['admin-sources'], '/admin/sources', undefined, { enabled: canView });

  const setRole = useApiMutation('PATCH', (v: any) => `/admin/users/${v.id}/role`, [['admin-users'], ['admin-overview']]);
  const verifySource = useApiMutation('POST', (v: any) => `/admin/sources/${v.id}/verify`, [['admin-sources'], ['admin-overview']]);

  const tabs = useMemo(() => {
    const t: Array<{ key: string; label: string; count?: number }> = [{ key: 'overview', label: 'Overview' }];
    if (isPlatform) t.push({ key: 'users', label: 'Users', count: users.data?.length });
    t.push({ key: 'audit', label: 'Audit log', count: audit.data?.length });
    t.push({ key: 'sources', label: 'Knowledge sources', count: sources.data?.length });
    t.push({ key: 'integrations', label: 'Integrations' });
    return t;
  }, [isPlatform, users.data, audit.data, sources.data]);

  if (!canView) {
    return (
      <Page>
        <PageHeader
          eyebrow="Control · Admin console"
          title="Organization and platform administration"
          description="This console is restricted to Organization Admin and Platform Admin roles by the API."
        />
        <InfoNote tone="warn" icon={<Lock className="h-3.5 w-3.5" />} title="Server-side role check">
          Your current role is <span className="font-semibold text-ink">{titleCase(user?.role)}</span>. The navigation hides this page, but the
          API would reject the request even if it were opened directly. Switch to an admin persona to inspect the console.
        </InfoNote>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {[
            { persona: 'org_admin', label: 'Priya Nair — Organization Admin', desc: 'Overview, audit log, knowledge sources and organization scoping.' },
            { persona: 'platform_admin', label: 'Samira Chowdhury — Platform Admin', desc: 'Everything in the organization console plus user role administration.' },
          ].map((p) => (
            <Card key={p.persona} className="p-4">
              <div className="flex items-center gap-2">
                <span className="rounded-lg border border-accent/30 bg-accent/10 p-2 text-accent"><ShieldCheck className="h-4 w-4" /></span>
                <h3 className="text-sm font-semibold text-ink">{p.label}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{p.desc}</p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => loginDemo(p.persona).then(() => push({ title: 'Admin persona active', description: p.label, tone: 'success' }))}
              >
                Switch persona
              </Button>
            </Card>
          ))}
        </div>
      </Page>
    );
  }

  if (overview.isLoading) return <Page><LoadingPane /></Page>;
  if (overview.error) return <Page><ErrorPane error={overview.error} onRetry={() => overview.refetch()} /></Page>;
  const d = overview.data;
  if (!d) return null;

  return (
    <Page>
      <PageHeader
        eyebrow={`Control · Admin console · ${titleCase(user?.role)}`}
        title="Governance and operations"
        description="Aggregate, synthetic-only operational data. Every administrative action is written to the audit log."
        actions={
          <Button size="sm" variant="outline" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => { void overview.refetch(); void audit.refetch(); }}>
            Refresh
          </Button>
        }
      />

      <InfoNote tone="accent" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Scope of this console">
        {isPlatform
          ? 'Platform Admin: aggregate metrics, user roles, audit entries and source verification across the demo dataset.'
          : 'Organization Admin: aggregate metrics, audit entries and knowledge source verification. User role changes are platform-admin only.'}
      </InfoNote>

      <Tabs tabs={tabs} value={tab} onChange={setTab} className="mt-4" />

      {tab === 'overview' ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiTile label="Profiles" value={d.users} sub={`${d.organizations} organizations`} icon={<Users className="h-4 w-4" />} tone="accent" />
            <KpiTile label="Cases" value={d.cases} sub={`${d.documents} documents`} icon={<FolderOpen className="h-4 w-4" />} tone="info" />
            <KpiTile label="Agent runs" value={d.agentRuns} sub={`${d.workflowRuns} workflow runs`} icon={<Bot className="h-4 w-4" />} tone="success" />
            <KpiTile label="Audit events" value={d.auditEvents} sub={`${d.pendingApprovals} pending approvals`} icon={<Gavel className="h-4 w-4" />} tone="warn" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Cases by status" subtitle="Readiness and lifecycle states across the demo tenant." icon={<Activity className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.caseStatus.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-ink-muted">No cases recorded.</li>
                ) : (
                  d.caseStatus.map((s: any) => (
                    <li key={s.status} className="flex items-center justify-between px-4 py-2.5">
                      <span className="text-xs text-ink-dim">{titleCase(s.status)}</span>
                      <Badge tone="neutral">{s.count}</Badge>
                    </li>
                  ))
                )}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Agent usage" subtitle="Deterministic rule-based agent executions." icon={<Bot className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.agentUsage.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-ink-muted">No agent executions yet.</li>
                ) : (
                  d.agentUsage.map((a: any) => (
                    <li key={a.agent} className="flex items-center justify-between px-4 py-2.5">
                      <span className="text-xs text-ink-dim">{titleCase(a.agent)}</span>
                      <span className="mono text-2xs text-ink-faint">{a.runs} runs · {a.avgMs}ms avg</span>
                    </li>
                  ))
                )}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Top audit actions" subtitle="Most frequent recorded events." icon={<Gavel className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.topActions.map((a: any) => (
                  <li key={a.action} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <span className="mono min-w-0 truncate text-2xs text-ink-dim">{a.action}</span>
                    <Badge tone="neutral">{a.count}</Badge>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <CardHeader title="Knowledge health" subtitle="Sources, documents and stale verification." icon={<BookOpen className="h-4 w-4" />} />
              <div className="space-y-2 p-4 text-xs text-ink-muted">
                <div className="flex items-center justify-between"><span>Documents</span><span className="mono text-ink-dim">{d.knowledge.documents}</span></div>
                <div className="flex items-center justify-between"><span>Active sources</span><span className="mono text-ink-dim">{d.knowledge.sources.active ?? 0}</span></div>
                <div className="flex items-center justify-between"><span>Stale sources (&gt;180 days)</span><span className={cn('mono', d.knowledge.staleSources > 0 ? 'text-warn' : 'text-ink-dim')}>{d.knowledge.staleSources}</span></div>
                <p className="pt-1 text-2xs leading-relaxed text-ink-faint">
                  Knowledge entries are general public information with a source, jurisdiction and verification date. They are not legal advice.
                </p>
              </div>
            </Card>
          </div>

          <InfoNote tone="neutral" icon={<Database className="h-3.5 w-3.5" />} title={`Runtime: ${d.runtime === 'browser' ? 'browser (SQLite WASM)' : 'Node (node:sqlite)'}`}>
            Metrics are computed from the same shared API layer used by every portal. No statistics on this page are invented: each number is a
            query result over the seeded synthetic dataset.
          </InfoNote>
        </div>
      ) : null}

      {tab === 'users' ? (
        <div className="mt-4">
          {!isPlatform ? (
            <InfoNote tone="warn" icon={<Lock className="h-3.5 w-3.5" />} title="Platform Admin only">
              User administration is restricted to the Platform Admin role.
            </InfoNote>
          ) : users.isLoading ? (
            <LoadingPane rows={3} />
          ) : users.error ? (
            <ErrorPane error={users.error} onRetry={() => users.refetch()} />
          ) : (
            <Card>
              <CardHeader
                title="Users and roles"
                subtitle="Role changes take effect on the next session resolution and are audited."
                icon={<UserCog className="h-4 w-4" />}
              />
              <Table>
                <thead>
                  <tr>
                    <Th>Person</Th>
                    <Th>Role</Th>
                    <Th>Organization</Th>
                    <Th>Status</Th>
                    <Th>Last sign-in</Th>
                  </tr>
                </thead>
                <tbody>
                  {(users.data ?? []).map((u: any) => (
                    <tr key={u.id}>
                      <Td>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-ink">{u.full_name}</p>
                          <p className="truncate text-2xs text-ink-faint">{u.email}</p>
                        </div>
                      </Td>
                      <Td>
                        <Select
                          aria-label={`Role for ${u.full_name}`}
                          value={u.role}
                          disabled={u.id === user?.id || setRole.isPending}
                          onChange={(e) =>
                            setRole.mutate(
                              { id: u.id, role: e.target.value },
                              {
                                onSuccess: () => push({ title: 'Role updated', description: `${u.full_name} → ${titleCase(e.target.value)}`, tone: 'success' }),
                                onError: (err) => push({ title: 'Could not change role', description: err.message, tone: 'danger' }),
                              },
                            )
                          }
                          className="h-8 w-44"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r} value={r}>{titleCase(r)}</option>
                          ))}
                        </Select>
                      </Td>
                      <Td><span className="text-2xs text-ink-muted">{u.org_name ?? '—'}</span></Td>
                      <Td><Badge tone={u.status === 'active' ? 'success' : 'danger'}>{u.status}</Badge></Td>
                      <Td><span className="text-2xs text-ink-faint">{u.last_login_at ? relativeTime(u.last_login_at) : 'never'}</span></Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <p className="border-t border-line/60 px-4 py-2 text-2xs text-ink-faint">
                You cannot remove your own platform-admin role. All changes are synthetic demo records.
              </p>
            </Card>
          )}
        </div>
      ) : null}

      {tab === 'audit' ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Filter by action, entity or actor…"
                className="pl-8"
                aria-label="Filter audit log"
              />
            </div>
            <span className="text-2xs text-ink-faint">{(audit.data ?? []).length} entries</span>
          </div>
          {audit.isLoading ? (
            <LoadingPane rows={3} />
          ) : audit.error ? (
            <ErrorPane error={audit.error} onRetry={() => audit.refetch()} />
          ) : (
            <Card>
              <Table>
                <thead>
                  <tr>
                    <Th>When</Th>
                    <Th>Action</Th>
                    <Th>Entity</Th>
                    <Th>Actor</Th>
                    <Th>Metadata</Th>
                  </tr>
                </thead>
                <tbody>
                  {(audit.data ?? []).map((a: any) => (
                    <tr key={a.id}>
                      <Td><span className="whitespace-nowrap text-2xs text-ink-faint">{relativeTime(a.created_at)}</span></Td>
                      <Td><span className="mono text-2xs text-ink-dim">{a.action}</span></Td>
                      <Td><span className="text-2xs text-ink-muted">{a.entity_type}{a.entity_id ? ` · ${a.entity_id}` : ''}</span></Td>
                      <Td>
                        <span className="text-2xs text-ink-muted">{a.actor_name ?? 'system'}</span>
                        {a.actor_role ? <span className="block text-2xs text-ink-faint">{titleCase(a.actor_role)}</span> : null}
                      </Td>
                      <Td>
                        <span className="mono block max-w-[22rem] truncate text-2xs text-ink-faint">
                          {Object.keys(a.metadata ?? {}).length ? JSON.stringify(a.metadata) : '—'}
                        </span>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          )}
        </div>
      ) : null}

      {tab === 'sources' ? (
        <div className="mt-4">
          {sources.isLoading ? (
            <LoadingPane rows={3} />
          ) : sources.error ? (
            <ErrorPane error={sources.error} onRetry={() => sources.refetch()} />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {(sources.data ?? []).map((s: any) => (
                <Card key={s.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[0.8125rem] font-semibold text-ink">{s.name}</p>
                      <p className="mt-0.5 text-2xs text-ink-faint">{s.publisher} · {s.jurisdiction}</p>
                    </div>
                    <Badge tone={s.status === 'active' ? 'success' : 'neutral'}>{s.status}</Badge>
                  </div>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink-muted">{s.notes}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-2xs text-ink-faint">
                    <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" /> {s.documents} docs</span>
                    <span className="inline-flex items-center gap-1"><CheckCircle2 className="h-3 w-3" /> verified {formatDate(s.verified_at)}</span>
                    <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-accent hover:underline">
                      <Link2 className="h-3 w-3" /> official
                    </a>
                  </div>
                  {isPlatform ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      loading={verifySource.isPending}
                      onClick={() =>
                        verifySource.mutate(
                          { id: s.id },
                          {
                            onSuccess: () => push({ title: 'Source re-verified', description: s.name, tone: 'success' }),
                            onError: (e) => push({ title: 'Verification failed', description: e.message, tone: 'danger' }),
                          },
                        )
                      }
                    >
                      Mark verified now
                    </Button>
                  ) : null}
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'integrations' ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(d.integrations ?? []).map((i: any) => (
            <Card key={i.key} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[0.8125rem] font-semibold text-ink">{i.name}</p>
                <Badge tone={i.status === 'available' ? 'success' : i.status === 'planned' ? 'info' : 'warn'}>{i.status}</Badge>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{i.fallback}</p>
            </Card>
          ))}
          <Card className="p-4 md:col-span-2">
            <div className="flex items-start gap-2">
              <Workflow className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
              <p className="text-xs leading-relaxed text-ink-muted">
                No hosted LLM, OCR, email, maps or live-listing credentials were available in this environment. Each unavailable integration is
                replaced by a clearly labelled deterministic or synthetic fallback — never presented as a live service.
              </p>
            </div>
          </Card>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-line/70 bg-navy-850 px-3 py-2 text-2xs text-ink-faint">
        <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" /> {d.organizations} organizations</span>
        <span className="inline-flex items-center gap-1"><FolderOpen className="h-3 w-3" /> {d.cases} cases</span>
        <span className="inline-flex items-center gap-1"><Database className="h-3 w-3" /> {d.documents} documents</span>
        <span className="ml-auto inline-flex items-center gap-1"><ShieldCheck className="h-3 w-3" /> Audit logging enabled</span>
      </div>
    </Page>
  );
}
