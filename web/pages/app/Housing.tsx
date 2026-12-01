import React, { useState } from 'react';
import { Accessibility, BedDouble, Building2, CalendarClock, Home, MapPin, Save, Sparkles, Wallet } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, Select, Tabs, Textarea, useToast } from '../../components/ui';
import { formatDate, relativeTime, titleCase } from '../../lib/format';

const STAGES = ['saved', 'inquired', 'viewing_scheduled', 'applied', 'declined'];

export default function Housing() {
  const { push } = useToast();
  const housing = useApiQuery<any>(['housing'], '/housing');
  const [tab, setTab] = useState('listings');
  const [form, setForm] = useState<any>(null);
  const savePrefs = useApiMutation('PUT', () => '/housing/preferences', [['housing'], ['overview'], ['approvals']]);
  const saveListing = useApiMutation('POST', (v: any) => `/housing/save/${v.id}`, [['housing']]);
  const updateSaved = useApiMutation('PATCH', (v: any) => `/housing/saved/${v.id}`, [['housing']]);

  if (housing.isLoading) return <Page><LoadingPane /></Page>;
  if (housing.error) return <Page><ErrorPane error={housing.error} onRetry={() => housing.refetch()} /></Page>;

  const d = housing.data;
  const p = form ?? {
    city: d.preferences?.city ?? '',
    country: d.preferences?.country ?? 'CA',
    budgetMax: d.preferences?.budget_max ?? '',
    householdSize: d.preferences?.household_size ?? '',
    accommodationType: d.preferences?.accommodation_type ?? '',
    accessibilityNeeds: d.preferences?.accessibility_needs ?? '',
    moveInBy: d.preferences?.move_in_by ? String(d.preferences.move_in_by).slice(0, 10) : '',
    notes: d.preferences?.notes ?? '',
  };
  const set = (k: string, v: any) => setForm({ ...p, [k]: v });
  const savedIds = new Set(d.saved.map((s: any) => s.listing_id));
  const inBudget = d.listings.filter((l: any) => l.withinBudget !== false).length;

  return (
    <Page>
      <PageHeader
        eyebrow="Settlement · Housing"
        title="Housing workspace"
        description="Compare fictional listings against your budget and accessibility needs, and track viewings. Nothing here is a real vacancy."
        actions={
          <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('Find housing support and explain what to check in a lease.', true)}>
            Ask about housing
          </Button>
        }
      />

      <InfoNote tone="warn" title="Synthetic listings">
        Prices, addresses, landlords and availability are fictional demo records. Digonto does not claim availability and does not contact landlords.
        Always verify a listing and your rights with a local service.
      </InfoNote>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-3.5"><p className="label">Listings</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.listings.length}</p><p className="mt-0.5 text-xs text-ink-muted">{inBudget} within budget</p></Card>
        <Card className="p-3.5"><p className="label">Saved</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{d.saved.length}</p><p className="mt-0.5 text-xs text-ink-muted">Tracked viewings and inquiries</p></Card>
        <Card className="p-3.5"><p className="label">Budget</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{d.preferences?.budget_max ? `$${d.preferences.budget_max}` : '—'}</p><p className="mt-0.5 text-xs text-ink-muted">{d.preferences?.city ?? 'No city set'} · {d.preferences?.currency ?? 'CAD'}/month</p></Card>
      </div>

      <Tabs className="mb-3 mt-4" value={tab} onChange={setTab} tabs={[{ key: 'listings', label: 'Listings', count: d.listings.length }, { key: 'saved', label: 'Saved & viewings', count: d.saved.length }, { key: 'preferences', label: 'Preferences' }]} />

      {tab === 'listings' ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {d.listings.map((l: any) => {
            const saved = savedIds.has(l.id);
            return (
              <Card key={l.id} className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="warn">synthetic</Badge>
                      {l.withinBudget === true ? <Badge tone="success">within budget</Badge> : l.withinBudget === false ? <Badge tone="danger">over budget</Badge> : null}
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold leading-snug text-ink">{l.title}</h3>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-2xs text-ink-muted"><MapPin className="h-2.5 w-2.5" /> {l.city}, {l.country}</p>
                  </div>
                  <p className="mono shrink-0 text-sm font-semibold text-ink">${l.rent}<span className="text-2xs font-normal text-ink-faint">/mo</span></p>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-2xs text-ink-muted">
                  <span className="inline-flex items-center gap-1"><BedDouble className="h-3 w-3" /> {l.bedrooms} bed</span>
                  <span className="inline-flex items-center gap-1"><Building2 className="h-3 w-3" /> {titleCase(l.accommodation_type)}</span>
                  {l.accessibility ? <span className="inline-flex items-center gap-1"><Accessibility className="h-3 w-3" /> {l.accessibility}</span> : null}
                </div>
                {l.notes ? <p className="mt-2 text-2xs leading-relaxed text-ink-muted">{l.notes}</p> : null}
                <p className="mt-2 inline-flex items-center gap-1 text-2xs text-ink-faint"><CalendarClock className="h-3 w-3" /> available {formatDate(l.available_from)} · {l.landlord_demo}</p>
                <div className="mt-auto pt-3">
                  <Button
                    size="sm" variant={saved ? 'subtle' : 'outline'} className="w-full" disabled={saved}
                    loading={saveListing.isPending && (saveListing.variables as any)?.id === l.id}
                    onClick={() => saveListing.mutate({ id: l.id }, {
                      onSuccess: () => push({ title: 'Saved', description: 'Added to your tracked options.', tone: 'success' }),
                      onError: (e) => push({ title: 'Could not save', description: e.message, tone: 'danger' }),
                    })}
                  >
                    {saved ? 'Saved' : 'Save option'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : null}

      {tab === 'saved' ? (
        <Card>
          <CardHeader title="Saved options" subtitle="Track inquiry and viewing stages. No message is sent to a landlord." icon={<Home className="h-4 w-4" />} />
          {d.saved.length === 0 ? <div className="p-4"><EmptyState title="Nothing saved" description="Save a listing to compare it and track a viewing." /></div> : (
            <ul className="divide-y divide-line/50">
              {d.saved.map((s: any) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[0.8125rem] font-medium text-ink">{s.title}</p>
                      <Badge tone={s.stage === 'declined' ? 'danger' : s.stage === 'applied' ? 'accent' : 'neutral'}>{titleCase(s.stage)}</Badge>
                    </div>
                    <p className="mt-0.5 text-2xs text-ink-faint">{s.city} · ${s.rent} {s.currency} · {s.bedrooms} bed · saved {relativeTime(s.created_at)}{s.viewing_at ? ` · viewing ${formatDate(s.viewing_at)}` : ''}</p>
                    {s.notes ? <p className="mt-1 text-2xs leading-relaxed text-ink-muted">{s.notes}</p> : null}
                  </div>
                  <Select
                    value={s.stage}
                    onChange={(e) => updateSaved.mutate({ id: s.id, stage: e.target.value } as any, {
                      onSuccess: () => push({ title: 'Stage updated', tone: 'success' }),
                      onError: (err) => push({ title: 'Update failed', description: err.message, tone: 'danger' }),
                    })}
                    className="w-44"
                    aria-label={`Stage for ${s.title}`}
                  >
                    {STAGES.map((st) => <option key={st} value={st}>{titleCase(st)}</option>)}
                  </Select>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}

      {tab === 'preferences' ? (
        <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <Card>
            <CardHeader title="Housing preferences" subtitle="Changing preferences runs the housing workflow and asks for approval before proposing a next step." icon={<Wallet className="h-4 w-4" />} />
            <div className="space-y-3 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="City"><Input value={p.city} onChange={(e) => set('city', e.target.value)} maxLength={80} /></Field>
                <Field label="Country"><Input value={p.country} onChange={(e) => set('country', e.target.value.toUpperCase())} maxLength={2} /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Maximum monthly rent"><Input type="number" min={0} value={p.budgetMax} onChange={(e) => set('budgetMax', e.target.value === '' ? null : Number(e.target.value))} /></Field>
                <Field label="Household size"><Input type="number" min={1} max={20} value={p.householdSize} onChange={(e) => set('householdSize', e.target.value === '' ? null : Number(e.target.value))} /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Accommodation type">
                  <Select value={p.accommodationType} onChange={(e) => set('accommodationType', e.target.value)}>
                    <option value="">Any</option>
                    {['apartment', 'condo', 'basement', 'co_op', 'furnished', 'house'].map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
                  </Select>
                </Field>
                <Field label="Move in by"><Input type="date" value={p.moveInBy} onChange={(e) => set('moveInBy', e.target.value)} /></Field>
              </div>
              <Field label="Accessibility needs"><Input value={p.accessibilityNeeds} onChange={(e) => set('accessibilityNeeds', e.target.value)} maxLength={200} /></Field>
              <Field label="Notes"><Textarea value={p.notes} onChange={(e) => set('notes', e.target.value)} maxLength={1000} /></Field>
              <Button
                variant="primary" size="sm" icon={<Save className="h-3.5 w-3.5" />} loading={savePrefs.isPending}
                onClick={() => savePrefs.mutate({
                  city: p.city, country: p.country, budgetMax: p.budgetMax, householdSize: p.householdSize,
                  accommodationType: p.accommodationType || null, accessibilityNeeds: p.accessibilityNeeds,
                  moveInBy: p.moveInBy || null, notes: p.notes,
                } as any, {
                  onSuccess: (res: any) => {
                    setForm(null);
                    push({
                      title: 'Preferences saved',
                      description: res?.workflow?.status === 'awaiting_approval' ? 'The housing workflow is waiting for your approval.' : 'Listings re-ranked against your budget.',
                      tone: 'success',
                    });
                  },
                  onError: (e) => push({ title: 'Save failed', description: e.message, tone: 'danger' }),
                })}
              >
                Save preferences
              </Button>
            </div>
          </Card>
          <InfoNote tone="neutral" title="Tenant checks worth doing">
            Confirm the lease term, deposit rules, utilities, repair responsibilities and notice periods for your province or state. Local tenant
            organizations and settlement services can explain your rights — Digonto does not give legal advice.
          </InfoNote>
        </div>
      ) : null}
    </Page>
  );
}
