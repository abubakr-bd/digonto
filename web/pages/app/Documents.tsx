import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowUpRight, CalendarClock, FileText, FileWarning, Filter, Search, ShieldCheck, Upload,
} from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote } from '../../components/Page';
import {
  Badge, Button, Card, CardHeader, EmptyState, Field, Input, Modal, Select, useToast,
} from '../../components/ui';
import { bytes, cn, daysUntil, formatDate, relativeTime, titleCase } from '../../lib/format';

const CATEGORIES = ['identity', 'passport', 'immigration', 'education', 'employment', 'financial', 'housing', 'language', 'other'];
const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', txt: 'text/plain',
};

function docTone(status: string) {
  if (status === 'needs_review') return 'warn' as const;
  if (status === 'expired') return 'danger' as const;
  if (status === 'archived') return 'neutral' as const;
  return 'success' as const;
}

export default function Documents() {
  const navigate = useNavigate();
  const { push } = useToast();
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [open, setOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    title: '', category: 'education', caseId: params.get('case') ?? '', expiresAt: '', issuedAt: '',
  });
  const [file, setFile] = useState<{ name: string; mime: string; size: number; base64: string } | null>(null);

  const docs = useApiQuery<any[]>(['documents', search, category], '/documents', { q: search || undefined, category: category || undefined });
  const cases = useApiQuery<any[]>(['cases'], '/cases');
  const overview = useApiQuery<any>(['overview'], '/overview');
  const upload = useApiMutation('POST', () => '/documents', [['documents'], ['overview'], ['cases']]);

  const rows = docs.data ?? [];
  const missing = overview.data?.attention?.missing ?? [];
  const expiring = useMemo(
    () => rows.filter((d) => d.expires_at && (daysUntil(d.expires_at) ?? 999) <= 30).sort((a, b) => (daysUntil(a.expires_at) ?? 0) - (daysUntil(b.expires_at) ?? 0)),
    [rows],
  );
  const needsReview = rows.filter((d) => d.status === 'needs_review').length;

  async function pickFile(f: File | null) {
    if (!f) { setFile(null); return; }
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    const mime = MIME_BY_EXT[ext];
    if (!mime) {
      push({ title: 'Unsupported file type', description: 'Use PDF, PNG, JPEG, WebP or TXT.', tone: 'danger' });
      return;
    }
    if (f.size > 2.5 * 1024 * 1024) {
      push({ title: 'File too large for the demo runtime', description: 'Keep uploads under 2.5 MB. Nothing was sent.', tone: 'danger' });
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(f);
    }).catch((e) => { push({ title: 'Could not read file', description: e.message, tone: 'danger' }); return ''; });
    if (!base64) return;
    setFile({ name: f.name, mime, size: f.size, base64 });
    setForm((v) => ({ ...v, title: v.title || f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') }));
  }

  function submit() {
    if (!file) { push({ title: 'Choose a file first', tone: 'warn' }); return; }
    upload.mutate(
      {
        title: form.title.trim(),
        category: form.category,
        fileName: file.name,
        mimeType: file.mime,
        sizeBytes: file.size,
        caseId: form.caseId || null,
        expiresAt: form.expiresAt || null,
        issuedAt: form.issuedAt || null,
        contentBase64: file.base64,
      } as any,
      {
        onSuccess: (res: any) => {
          setOpen(false);
          setFile(null);
          setForm({ title: '', category: 'education', caseId: '', expiresAt: '', issuedAt: '' });
          if (fileRef.current) fileRef.current.value = '';
          push({ title: 'Document uploaded', description: 'Stored in the private demo scope. Extraction is simulated.', tone: 'success' });
          navigate(`/app/documents/${res.id}`);
        },
        onError: (e) => push({ title: 'Upload failed', description: e.message, tone: 'danger' }),
      },
    );
  }

  if (docs.isLoading) return <Page><LoadingPane /></Page>;
  if (docs.error) return <Page><ErrorPane error={docs.error} onRetry={() => docs.refetch()} /></Page>;

  return (
    <Page>
      <PageHeader
        eyebrow="Workspace · Documents"
        title="Your document vault"
        description="Private-by-default document metadata, expiry tracking, missing-item detection and a human review gate for every extracted field."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => askDigonto('Which documents are missing?', true)}>Ask: what is missing?</Button>
            <Button variant="primary" size="sm" icon={<Upload className="h-3.5 w-3.5" />} onClick={() => setOpen(true)}>Upload document</Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card className="p-3.5">
          <p className="label">Documents</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{rows.length}</p>
          <p className="mt-0.5 text-xs text-ink-muted">{needsReview} need review</p>
        </Card>
        <Card className="p-3.5">
          <p className="label">Expiring ≤ 30 days</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-warn">{expiring.length}</p>
          <p className="mt-0.5 text-xs text-ink-muted">Renewal reminders are generated from dates, not guessed.</p>
        </Card>
        <Card className="p-3.5">
          <p className="label">Required but missing</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-danger">{missing.length}</p>
          <p className="mt-0.5 text-xs text-ink-muted">Across your active cases</p>
        </Card>
      </div>

      {expiring.length > 0 ? (
        <div className="mb-4">
          <InfoNote tone="warn" icon={<CalendarClock className="h-3.5 w-3.5" />} title="Expiry watch">
            {expiring.map((d) => `${d.title} (${daysUntil(d.expires_at)! < 0 ? 'expired' : `${daysUntil(d.expires_at)}d`})`).join(' · ')}
          </InfoNote>
        </div>
      ) : null}

      {missing.length > 0 ? (
        <div className="mb-4">
          <InfoNote tone="neutral" icon={<FileWarning className="h-3.5 w-3.5" />} title="Missing from a case checklist">
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {missing.map((m: any) => (
                <Link key={m.id} to={`/app/cases/${m.caseId}`} className="text-accent hover:underline">
                  {m.item}
                </Link>
              ))}
            </div>
          </InfoNote>
        </div>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, file or category" className="pl-8" aria-label="Search documents" />
        </div>
        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-ink-faint" />
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40" aria-label="Filter by category">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
          </Select>
        </div>
        <span className="ml-auto text-2xs text-ink-faint">{rows.length} file{rows.length === 1 ? '' : 's'}</span>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<FileText className="h-5 w-5" />} title="No documents match" description="Adjust the filters or upload a document to begin." action={<Button size="sm" onClick={() => setOpen(true)}>Upload a document</Button>} />
      ) : (
        <Card>
          <CardHeader title="Documents" subtitle="Select a row to review extraction fields, preview the file and manage expiry." icon={<FileText className="h-4 w-4" />} />
          <ul className="divide-y divide-line/50">
            {rows.map((d) => {
              const due = daysUntil(d.expires_at);
              return (
                <li key={d.id}>
                  <button onClick={() => navigate(`/app/documents/${d.id}`)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-navy-800/60">
                    <span className="mt-0.5 rounded-lg border border-line bg-navy-900 p-2 text-ink-muted"><FileText className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[0.8125rem] font-medium text-ink">{d.title}</p>
                        <Badge tone={docTone(d.status)}>{titleCase(d.status)}</Badge>
                        <Badge tone="neutral">{titleCase(d.category)}</Badge>
                        {d.is_synthetic ? <Badge tone="accent">synthetic</Badge> : null}
                      </div>
                      <p className="mt-0.5 truncate text-2xs text-ink-faint">
                        {d.file_name} · {bytes(d.size_bytes)} · uploaded {relativeTime(d.uploaded_at)}
                        {d.case_title ? ` · ${d.case_title}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {d.expires_at ? (
                        <span className={cn('inline-flex items-center gap-1 text-2xs', due !== null && due < 0 ? 'text-danger' : due !== null && due <= 30 ? 'text-warn' : 'text-ink-faint')}>
                          <AlertTriangle className="h-3 w-3" /> {formatDate(d.expires_at)}
                        </span>
                      ) : <span className="text-2xs text-ink-faint">No expiry</span>}
                    </div>
                    <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-ink-faint" />
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="mt-4">
        <InfoNote tone="neutral" icon={<ShieldCheck className="h-3.5 w-3.5" />} title="Storage and access">
          Files are stored in the private runtime scope for this demo. Access is checked server-side against the document owner and case
          assignment before metadata or bytes are returned. Every read, upload, review and delete is written to the audit trail.
        </InfoNote>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Upload a document"
        description="The file stays in this runtime. OCR extraction is SIMULATED and every low-confidence field must be confirmed by you."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={upload.isPending} disabled={!file || form.title.trim().length < 2} onClick={submit}>
              Upload
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="File" required hint="PDF, PNG, JPEG, WebP or TXT. Maximum 2.5 MB in the demo runtime.">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
              onChange={(e) => void pickFile(e.target.files?.[0] ?? null)}
              className="block w-full cursor-pointer rounded-lg border border-line bg-navy-900 px-3 py-2 text-xs text-ink-muted file:mr-3 file:rounded-md file:border-0 file:bg-navy-700 file:px-2.5 file:py-1.5 file:text-xs file:text-ink"
            />
          </Field>
          {file ? <p className="text-2xs text-ok">{file.name} · {bytes(file.size)} ready</p> : null}
          <Field label="Title" required>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Degree certificate" maxLength={200} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
              </Select>
            </Field>
            <Field label="Attach to case">
              <Select value={form.caseId} onChange={(e) => setForm({ ...form, caseId: e.target.value })}>
                <option value="">No case</option>
                {(cases.data ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Issued on">
              <Input type="date" value={form.issuedAt} onChange={(e) => setForm({ ...form, issuedAt: e.target.value })} />
            </Field>
            <Field label="Expires on" hint="Used for renewal reminders. Leave blank if the document has no expiry.">
              <Input type="date" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
            </Field>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
