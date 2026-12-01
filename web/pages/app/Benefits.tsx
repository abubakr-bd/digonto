import React, { useState } from 'react';
import { ArrowUpRight, Bookmark, BookmarkCheck, HandCoins, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, EmptyState, Input, Select, useToast } from '../../components/ui';
import { formatDate, titleCase } from '../../lib/format';

export default function Benefits() {
  const { push } = useToast();
  const [q, setQ] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const benefits = useApiQuery<any[]>(['benefits', q, jurisdiction], '/benefits', { q: q || undefined, jurisdiction: jurisdiction || undefined });
  const toggle = useApiMutation('POST', (v: any) => `/benefits/${v.id}/save`, [['benefits']]);

  if (benefits.isLoading) return <Page><LoadingPane /></Page>;
  if (benefits.error) return <Page><ErrorPane error={benefits.error} onRetry={() => benefits.refetch()} /></Page>;

  const rows = benefits.data ?? [];
  const jurisdictions = [...new Set(rows.map((b) => b.jurisdiction))];

  return (
    <Page>
      <PageHeader
        eyebrow="Settlement · Benefits"
        title="Sourced benefits information"
        description="Read what a program is and who decides eligibility — then go to the official channel. Digonto does not determine eligibility or amounts."
        actions={
          <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('What benefits can I look at?', true)}>
            Ask about benefits
          </Button>
        }
      />

      <div className="mb-4">
        <InfoNote tone="warn" icon={<ShieldAlert className="h-3.5 w-3.5" />} title="No eligibility decisions">
          Every entry shows its jurisdiction, source, official link and the date it was checked. Criteria summaries are general information only. Only the
          administering agency can decide eligibility and amounts.
        </InfoNote>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search programs or criteria" className="pl-8" aria-label="Search benefits" />
        </div>
        <Select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} className="w-40" aria-label="Filter by jurisdiction">
          <option value="">All jurisdictions</option>
          {['CA', 'US', 'UK'].map((j) => <option key={j} value={j}>{j}</option>)}
        </Select>
        <span className="ml-auto text-2xs text-ink-faint">{rows.length} program{rows.length === 1 ? '' : 's'}</span>
      </div>

      {rows.length === 0 ? <EmptyState icon={<HandCoins className="h-5 w-5" />} title="No programs match" description="Try a broader search or a different jurisdiction." /> : (
        <div className="grid gap-3 lg:grid-cols-2">
          {rows.map((b: any) => (
            <Card key={b.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="accent">{b.jurisdiction}</Badge>
                    <Badge tone="neutral">{titleCase(b.category)}</Badge>
                    {b.is_demo ? <Badge tone="warn">demo entry</Badge> : null}
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold leading-snug text-ink">{b.name}</h3>
                </div>
                <button
                  onClick={() => toggle.mutate({ id: b.id }, {
                    onSuccess: (res: any) => push({ title: res.saved ? 'Saved' : 'Removed', tone: 'success' }),
                    onError: (e) => push({ title: 'Could not update', description: e.message, tone: 'danger' }),
                  })}
                  className={b.saved ? 'text-accent' : 'text-ink-faint hover:text-accent'}
                  aria-label={b.saved ? `Remove ${b.name}` : `Save ${b.name}`}
                >
                  {b.saved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                </button>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{b.summary}</p>

              <div className="mt-3 rounded-lg border border-line/70 bg-navy-900 px-3 py-2">
                <p className="label mb-1">Who decides</p>
                <p className="text-xs leading-relaxed text-ink-dim">{b.criteria}</p>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-ink-faint">
                <span>Amount: {b.amount_note ?? 'Varies'}</span>
                <span>Source: {b.source_name ?? 'Official program page'}</span>
                <span>Checked {formatDate(b.verified_at)}</span>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <a href={b.official_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-2xs font-medium text-accent hover:underline">
                  Official information <ArrowUpRight className="h-3 w-3" />
                </a>
                {b.source_url ? (
                  <a href={b.source_url} target="_blank" rel="noreferrer noopener" className="text-2xs text-ink-faint hover:text-ink">source page</a>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </Page>
  );
}
