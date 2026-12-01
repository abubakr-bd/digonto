import React, { useState } from 'react';
import { ArrowUpRight, CalendarDays, CheckCircle2, Clock, HandHeart, MapPin, Send, Sparkles, Users } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Modal, Select, Tabs, Textarea, useToast } from '../../components/ui';
import { formatDate, relativeTime, titleCase } from '../../lib/format';

const REF_TONE: Record<string, 'success' | 'warn' | 'danger' | 'accent' | 'neutral'> = {
  accepted: 'success', sent: 'accent', awaiting_approval: 'warn', declined: 'danger', completed: 'success', draft: 'neutral',
};

export default function Community() {
  const { push } = useToast();
  const community = useApiQuery<any>(['community'], '/community');
  const [tab, setTab] = useState('services');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ serviceId: '', note: '' });
  const request = useApiMutation('POST', () => '/referrals', [['community'], ['approvals'], ['overview']]);
  const register = useApiMutation('POST', (v: any) => `/events/${v.id}/register`, [['community']]);

  if (community.isLoading) return <Page><LoadingPane /></Page>;
  if (community.error) return <Page><ErrorPane error={community.error} onRetry={() => community.refetch()} /></Page>;
  const d = community.data;

  return (
    <Page>
      <PageHeader
        eyebrow="Settlement · Community"
        title="Community & support"
        description="Connect to settlement services, events and a referral that a nonprofit must approve before it is sent."
        actions={
          <>
            <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('Find community support near me.', true)}>Find support</Button>
            <Button variant="primary" size="sm" icon={<Send className="h-3.5 w-3.5" />} onClick={() => { setForm({ serviceId: d.services[0]?.id ?? '', note: '' }); setOpen(true); }}>
              Request a referral
            </Button>
          </>
        }
      />

      <InfoNote tone="neutral" title="Referral consent">
        A referral request creates a pending approval. The receiving organization decides whether to accept it, and you can see the status here.
        Digonto does not send your profile to an organization without that approval.
      </InfoNote>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-3.5"><p className="label">Services</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.services.length}</p><p className="mt-0.5 text-xs text-ink-muted">Synthetic nonprofit catalogue</p></Card>
        <Card className="p-3.5"><p className="label">Events</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{d.events.length}</p><p className="mt-0.5 text-xs text-ink-muted">Moderated, approved demo events</p></Card>
        <Card className="p-3.5"><p className="label">My referrals</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.referrals.length}</p><p className="mt-0.5 text-xs text-ink-muted">{d.referrals.filter((r: any) => r.status === 'awaiting_approval').length} awaiting approval</p></Card>
      </div>

      <Tabs className="mb-3 mt-4" value={tab} onChange={setTab} tabs={[{ key: 'services', label: 'Services', count: d.services.length }, { key: 'events', label: 'Events', count: d.events.length }, { key: 'referrals', label: 'Referrals', count: d.referrals.length }]} />

      {tab === 'services' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {d.services.map((s: any) => (
            <Card key={s.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="neutral">{titleCase(s.category)}</Badge>
                    <Badge tone="warn">demo organization</Badge>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-ink">{s.name}</h3>
                  <p className="text-2xs text-ink-faint">{s.org_name} · {s.city}, {s.country}</p>
                </div>
                <Users className="h-4 w-4 text-ink-faint" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{s.description}</p>
              <p className="mt-2 text-2xs text-ink-faint">Languages: {s.languages ?? 'Not specified'}</p>
              <div className="mt-auto pt-3">
                <Button size="sm" variant="outline" className="w-full" onClick={() => { setForm({ serviceId: s.id, note: '' }); setOpen(true); }}>
                  Request referral
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'events' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {d.events.map((e: any) => (
            <Card key={e.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="accent">{titleCase(e.format)}</Badge>
                    <Badge tone="warn">demo event</Badge>
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-ink">{e.title}</h3>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-2xs text-ink-faint">
                    <CalendarDays className="h-3 w-3" /> {formatDate(e.starts_at)}
                    {e.city ? <><MapPin className="ml-1 h-3 w-3" /> {e.city}</> : null}
                  </p>
                </div>
                <span className="mono text-2xs text-ink-faint">{e.registered}/{e.capacity}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{e.description}</p>
              <div className="mt-auto pt-3">
                <Button
                  size="sm" variant="outline" className="w-full"
                  loading={register.isPending && (register.variables as any)?.id === e.id}
                  onClick={() => register.mutate({ id: e.id }, {
                    onSuccess: (res: any) => { push({ title: res.registered ? 'Registered' : 'Registration removed', tone: 'success' }); community.refetch(); },
                    onError: (err) => push({ title: 'Could not update registration', description: err.message, tone: 'danger' }),
                  })}
                >
                  Register interest
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      {tab === 'referrals' ? (
        <Card>
          <CardHeader title="My referral requests" subtitle="A referral moves to sent only after the organization approves it." icon={<HandHeart className="h-4 w-4" />} />
          {d.referrals.length === 0 ? <div className="p-4"><EmptyState title="No referrals yet" description="Request support from a service to start." /></div> : (
            <ul className="divide-y divide-line/50">
              {d.referrals.map((r: any) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[0.8125rem] font-medium text-ink">{r.service_name ?? 'Service referral'}</p>
                      <Badge tone={REF_TONE[r.status] ?? 'neutral'}>{titleCase(r.status)}</Badge>
                    </div>
                    <p className="mt-0.5 text-2xs text-ink-faint">Requested {relativeTime(r.created_at)}</p>
                    {r.note ? <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{r.note}</p> : null}
                  </div>
                  {r.status === 'awaiting_approval' ? (
                    <span className="inline-flex items-center gap-1 text-2xs text-warn"><Clock className="h-3 w-3" /> waiting on organization</span>
                  ) : r.status === 'accepted' || r.status === 'sent' ? (
                    <span className="inline-flex items-center gap-1 text-2xs text-ok"><CheckCircle2 className="h-3 w-3" /> approved</span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      <div className="mt-4">
        <InfoNote tone="neutral" icon={<ArrowUpRight className="h-3.5 w-3.5" />} title="Organizations in this demo">
          {d.organizations.map((o: any) => `${o.name} (${titleCase(o.type)})`).join(' · ')}. All are fictional and exist to demonstrate scoped access.
        </InfoNote>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Request a referral"
        description="This creates a pending approval for the organization. Your note is included in the request."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary" loading={request.isPending} disabled={!form.serviceId}
              onClick={() => request.mutate(form as any, {
                onSuccess: () => {
                  setOpen(false);
                  push({ title: 'Referral requested', description: 'The organization must approve it before it is sent.', tone: 'success' });
                  setTab('referrals');
                },
                onError: (e) => push({ title: 'Could not request referral', description: e.message, tone: 'danger' }),
              })}
            >
              Request referral
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Service" required>
            <Select value={form.serviceId} onChange={(e) => setForm({ ...form, serviceId: e.target.value })}>
              {d.services.map((s: any) => <option key={s.id} value={s.id}>{s.name} — {s.org_name}</option>)}
            </Select>
          </Field>
          <Field label="Note to the organization" hint="Do not include passport numbers or other sensitive identifiers.">
            <Textarea value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={1000} placeholder="What support are you looking for?" />
          </Field>
        </div>
      </Modal>
    </Page>
  );
}
