import React, { useState } from 'react';
import { ArrowUpRight, BookOpen, Database, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useApiQuery, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import { Badge, Button, Card, CardHeader, EmptyState, Input, Select } from '../../components/ui';
import { formatDate, titleCase } from '../../lib/format';

export default function Knowledge() {
  const [q, setQ] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');
  const sources = useApiQuery<any[]>(['knowledge-sources'], '/knowledge/sources');
  const results = useApiQuery<any>(['knowledge-search', submitted, jurisdiction], '/knowledge/search', { q: submitted, jurisdiction: jurisdiction || undefined, limit: '12' }, { enabled: submitted.trim().length > 0 });

  const hits = results.data?.hits ?? [];
  const list = sources.data ?? [];

  if (sources.isLoading) return <Page><LoadingPane /></Page>;
  if (sources.error) return <Page><ErrorPane error={sources.error} onRetry={() => sources.refetch()} /></Page>;

  return (
    <Page>
      <PageHeader
        eyebrow="Intelligence · Knowledge"
        title="Trusted knowledge base"
        description="Official sources with jurisdiction, publisher and verification date. Search is full-text and returns the source for every answer."
        actions={
          <Button variant="outline" size="sm" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto('What are the official sources behind your answers?', true)}>
            Ask about sources
          </Button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-3.5"><p className="label">Sources</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{list.length}</p><p className="mt-0.5 text-xs text-ink-muted">Government and assessment bodies</p></Card>
        <Card className="p-3.5"><p className="label">Documents</p><p className="mt-1 text-2xl font-semibold tabular-nums text-accent">{list.reduce((s, x) => s + Number(x.documents ?? 0), 0)}</p><p className="mt-0.5 text-xs text-ink-muted">Curated, source-linked entries</p></Card>
        <Card className="p-3.5"><p className="label">Verified</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ok">{list.filter((s) => s.verified_at).length}</p><p className="mt-0.5 text-xs text-ink-muted">Have a recorded check date</p></Card>
      </div>

      <Card className="mb-4">
        <div className="p-4">
          <form
            onSubmit={(e) => { e.preventDefault(); setSubmitted(q.trim()); }}
            className="flex flex-wrap items-end gap-2"
          >
            <div className="relative min-w-[14rem] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search e.g. credential assessment, work permit, proof of funds" className="pl-8" aria-label="Search knowledge base" />
            </div>
            <Select value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)} className="w-40" aria-label="Filter jurisdiction">
              <option value="">All jurisdictions</option>
              {['CA', 'US', 'UK', 'GLOBAL'].map((j) => <option key={j} value={j}>{j}</option>)}
            </Select>
            <Button type="submit" variant="primary" size="md">Search</Button>
          </form>
          <p className="mt-2 text-2xs text-ink-faint">
            Full-text search over curated official summaries. If no result matches, Digonto says so instead of inventing an answer.
          </p>
        </div>
      </Card>

      {submitted ? (
        <div className="mb-4">
          <Card>
            <CardHeader title={`Results for “${submitted}”`} subtitle={`${hits.length} result${hits.length === 1 ? '' : 's'} · every hit carries its source and check date`} icon={<Search className="h-4 w-4" />} />
            {results.isLoading ? <div className="p-4"><LoadingPane rows={2} /></div> : hits.length === 0 ? (
              <div className="p-4"><EmptyState title="No matching source" description="Try a different phrase. The assistant will not fabricate an answer when the knowledge base has no match." /></div>
            ) : (
              <ul className="divide-y divide-line/50">
                {hits.map((h: any) => (
                  <li key={h.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[0.8125rem] font-medium text-ink">{h.title}</p>
                      <Badge tone="neutral">{h.jurisdiction}</Badge>
                      <Badge tone="accent">{titleCase(h.category)}</Badge>
                      {h.is_official ? <Badge tone="success">official</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{h.excerpt}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-ink-faint">
                      <span>{h.source_name}</span>
                      <span>checked {formatDate(h.verified_at)}</span>
                      <a href={h.source_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-0.5 text-accent hover:underline">
                        open source <ArrowUpRight className="h-2.5 w-2.5" />
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}

      <Card>
        <CardHeader title="Source registry" subtitle="Publisher, jurisdiction, status and the last recorded verification." icon={<Database className="h-4 w-4" />} />
        <ul className="divide-y divide-line/50">
          {list.map((s: any) => (
            <li key={s.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[0.8125rem] font-medium text-ink">{s.name}</p>
                  <Badge tone="neutral">{s.jurisdiction}</Badge>
                  <Badge tone={s.status === 'active' ? 'success' : s.status === 'stale' ? 'warn' : 'neutral'}>{titleCase(s.status)}</Badge>
                </div>
                <p className="mt-0.5 text-2xs text-ink-faint">{s.publisher} · {titleCase(s.type)} · {s.documents} document{s.documents === 1 ? '' : 's'}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-2xs text-ink-faint">checked {formatDate(s.verified_at)}</span>
                <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-2xs text-accent hover:underline">
                  site <ArrowUpRight className="h-2.5 w-2.5" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="mt-4">
        <InfoNote tone="neutral" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Freshness policy">
          Knowledge entries show a check date. Stale sources are flagged and the assistant tells you when a page should be re-checked. Deadlines and
          amounts are never invented — if the source does not state one, neither does Digonto.
        </InfoNote>
      </div>
    </Page>
  );
}
