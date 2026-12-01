import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, FileText, FolderOpen, RefreshCw, Save, ShieldCheck, Sparkles, Trash2, UploadCloud,
} from 'lucide-react';
import { useApiQuery, useApiMutation, askDigonto } from '../../lib/hooks';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote, KeyValue } from '../../components/Page';
import { Badge, Button, Card, CardHeader, ConfirmButton, EmptyState, Field, Input, Progress, Select, useToast } from '../../components/ui';
import { bytes, cn, daysUntil, formatDate, relativeTime, titleCase } from '../../lib/format';

const CATEGORIES = ['identity', 'passport', 'immigration', 'education', 'employment', 'financial', 'housing', 'language', 'other'];

export default function DocumentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { push } = useToast();
  const detail = useApiQuery<any>(['document', id], `/documents/${id}`);
  const file = useApiQuery<any>(['document-file', id], `/documents/${id}/file`, undefined, { enabled: Boolean(detail.data?.hasFile) });

  const [edits, setEdits] = useState<Record<string, string>>({});
  const [meta, setMeta] = useState({ title: '', category: 'other', expiresAt: '' });
  const [ready, setReady] = useState(false);

  const runExtract = useApiMutation('POST', () => `/documents/${id}/extract`, [['document', id], ['documents'], ['overview']]);
  const review = useApiMutation('PATCH', (v: any) => `/documents/${id}/extractions/${v.extId}`, [['document', id], ['documents'], ['overview']]);
  const patch = useApiMutation('PATCH', () => `/documents/${id}`, [['document', id], ['documents'], ['overview']]);
  const remove = useApiMutation('DELETE', () => `/documents/${id}`, [['documents'], ['overview'], ['cases']]);

  const doc = detail.data?.document;

  useEffect(() => {
    if (doc && !ready) {
      setMeta({ title: doc.title, category: doc.category, expiresAt: doc.expires_at ? String(doc.expires_at).slice(0, 10) : '' });
      setReady(true);
    }
  }, [doc, ready]);

  if (detail.isLoading) return <Page><LoadingPane /></Page>;
  if (detail.error) return <Page><ErrorPane error={detail.error} onRetry={() => detail.refetch()} /></Page>;
  if (!doc) return null;

  const d = detail.data;
  const due = daysUntil(doc.expires_at);
  const pending = (d.extractions ?? []).filter((e: any) => e.needs_review).length;

  function confirmField(e: any) {
    review.mutate(
      { extId: e.id, value: edits[e.id] ?? e.field_value ?? '', confirmed: true },
      {
        onSuccess: () => {
          push({ title: 'Field confirmed', description: `${e.field_name} saved to the review record.`, tone: 'success' });
          setEdits((p) => { const n = { ...p }; delete n[e.id]; return n; });
        },
        onError: (err) => push({ title: 'Could not confirm field', description: err.message, tone: 'danger' }),
      },
    );
  }

  return (
    <Page>
      <Link to="/app/documents" className="mb-3 inline-flex items-center gap-1 text-2xs text-ink-muted hover:text-accent">
        <ArrowLeft className="h-3 w-3" /> All documents
      </Link>

      <PageHeader
        eyebrow={`Document · ${titleCase(doc.category)}`}
        title={doc.title}
        description={`${doc.file_name} · ${bytes(doc.size_bytes)} · uploaded ${relativeTime(doc.uploaded_at)}`}
        actions={
          <>
            <Button size="sm" variant="outline" icon={<Sparkles className="h-3.5 w-3.5" />} onClick={() => askDigonto(`Explain what "${doc.title}" is used for and what I should check.`, true)}>
              Ask about this document
            </Button>
            <ConfirmButton
              title="Delete this document?"
              description="The file and its extracted fields are removed from your workspace. The deletion is audited."
              confirmLabel="Delete document"
              onConfirm={async () => {
                await remove.mutateAsync({} as any, {
                  onError: (e) => push({ title: 'Delete failed', description: e.message, tone: 'danger' }),
                });
                push({ title: 'Document deleted', tone: 'success' });
                navigate('/app/documents');
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </ConfirmButton>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <Badge tone={doc.status === 'needs_review' ? 'warn' : doc.status === 'expired' ? 'danger' : doc.status === 'active' ? 'success' : 'neutral'}>{titleCase(doc.status)}</Badge>
        {doc.is_synthetic ? <Badge tone="accent">synthetic seed record</Badge> : <Badge tone="neutral">uploaded in this session</Badge>}
        {doc.expires_at ? (
          <Badge tone={due !== null && due < 0 ? 'danger' : due !== null && due <= 30 ? 'warn' : 'neutral'}>
            {due !== null && due < 0 ? `expired ${Math.abs(due)}d ago` : `expires ${formatDate(doc.expires_at)}`}
          </Badge>
        ) : null}
        {doc.case_id ? (
          <Link to={`/app/cases/${doc.case_id}`} className="inline-flex items-center gap-1 text-2xs text-accent hover:underline">
            <FolderOpen className="h-3 w-3" /> Open linked case
          </Link>
        ) : null}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Preview"
              subtitle={d.hasFile ? 'Bytes are served through an access-checked endpoint.' : 'Synthetic seed records have no binary file. The preview below is generated from metadata and labelled.'}
              icon={<FileText className="h-4 w-4" />}
            />
            <div className="p-4">
              {!d.hasFile ? (
                <div className="rounded-xl border border-dashed border-line bg-navy-900/60 p-6 text-center">
                  <UploadCloud className="mx-auto h-7 w-7 text-ink-faint" />
                  <p className="mt-2 text-sm font-medium text-ink">Synthetic record — no binary stored</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-ink-muted">
                    This seed document demonstrates metadata, checklist linkage and extraction review. It does not contain a real person's file.
                    Upload a new file to exercise the real storage path.
                  </p>
                </div>
              ) : file.isLoading ? (
                <div className="flex h-64 items-center justify-center text-xs text-ink-muted"><RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" /> Loading file…</div>
              ) : file.error ? (
                <ErrorPane error={file.error} onRetry={() => file.refetch()} />
              ) : file.data?.dataUrl ? (
                file.data.mime?.startsWith('image/') ? (
                  <img src={file.data.dataUrl} alt={`Preview of ${doc.title}`} className="max-h-[28rem] w-full rounded-lg border border-line object-contain" />
                ) : file.data.mime === 'application/pdf' ? (
                  <iframe src={file.data.dataUrl} title={`PDF preview of ${doc.title}`} className="h-[28rem] w-full rounded-lg border border-line bg-white" />
                ) : (
                  <pre className="max-h-72 overflow-auto rounded-lg border border-line bg-navy-900 p-3 text-xs text-ink-dim">Text preview is available in the browser download.</pre>
                )
              ) : (
                <p className="text-xs text-ink-muted">{file.data?.note ?? 'No preview available.'}</p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Extraction review"
              subtitle="SIMULATED extractor. No OCR model is connected; values are derived from metadata and low-confidence fields require your confirmation."
              icon={<ShieldCheck className="h-4 w-4" />}
              action={
                <Button size="sm" variant="outline" loading={runExtract.isPending} onClick={() => runExtract.mutate({} as any, { onSuccess: () => push({ title: 'Extraction run', description: 'Simulated fields refreshed.', tone: 'success' }) })}>
                  Run extractor
                </Button>
              }
            />
            {pending > 0 ? (
              <div className="border-b border-line/60 px-4 py-2">
                <InfoNote tone="warn" title={`${pending} field${pending === 1 ? '' : 's'} awaiting confirmation`}>
                  Confirm or correct each value. The document stays in “needs review” until every flagged field is resolved.
                </InfoNote>
              </div>
            ) : null}
            {(d.extractions ?? []).length === 0 ? (
              <div className="p-4"><EmptyState title="No extraction fields yet" description="Run the simulated extractor to generate reviewable fields." /></div>
            ) : (
              <ul className="divide-y divide-line/50">
                {d.extractions.map((e: any) => {
                  const confirmed = !e.needs_review;
                  return (
                    <li key={e.id} className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-ink">{e.field_name}</p>
                          <p className="mt-0.5 text-2xs text-ink-faint">engine: {e.engine} · confidence {Math.round((e.confidence ?? 0) * 100)}%</p>
                        </div>
                        <Badge tone={confirmed ? 'success' : 'warn'}>{confirmed ? 'confirmed' : 'needs review'}</Badge>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Input
                          value={edits[e.id] ?? e.field_value ?? ''}
                          onChange={(ev) => setEdits({ ...edits, [e.id]: ev.target.value })}
                          className="max-w-sm flex-1"
                          aria-label={`Value for ${e.field_name}`}
                          disabled={confirmed}
                        />
                        {!confirmed ? (
                          <Button size="sm" variant="primary" icon={<CheckCircle2 className="h-3.5 w-3.5" />} loading={review.isPending} onClick={() => confirmField(e)}>
                            Confirm
                          </Button>
                        ) : (
                          <span className="text-2xs text-ink-faint">reviewed {relativeTime(e.reviewed_at)}</span>
                        )}
                      </div>
                      <Progress value={Math.round((e.confidence ?? 0) * 100)} className="mt-2 max-w-sm" tone={(e.confidence ?? 0) >= 0.8 ? 'ok' : 'warn'} />
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Metadata" icon={<FileText className="h-4 w-4" />} />
            <div className="space-y-3 p-4">
              <Field label="Title" required>
                <Input value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} maxLength={200} />
              </Field>
              <Field label="Category">
                <Select value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                </Select>
              </Field>
              <Field label="Expiry date" hint="Leave blank for documents with no expiry.">
                <Input type="date" value={meta.expiresAt} onChange={(e) => setMeta({ ...meta, expiresAt: e.target.value })} />
              </Field>
              <Button
                variant="primary"
                size="sm"
                className="w-full"
                icon={<Save className="h-3.5 w-3.5" />}
                loading={patch.isPending}
                onClick={() =>
                  patch.mutate({ title: meta.title, category: meta.category, expiresAt: meta.expiresAt || null } as any, {
                    onSuccess: () => { push({ title: 'Document updated', tone: 'success' }); setReady(false); detail.refetch(); },
                    onError: (e) => push({ title: 'Update failed', description: e.message, tone: 'danger' }),
                  })
                }
              >
                Save metadata
              </Button>
            </div>
          </Card>

          <Card>
            <CardHeader title="Details" icon={<ShieldCheck className="h-4 w-4" />} />
            <dl className="px-4 py-2">
              <KeyValue label="File name" value={<span className="mono">{doc.file_name}</span>} />
              <KeyValue label="MIME type" value={doc.mime_type} />
              <KeyValue label="Size" value={bytes(doc.size_bytes)} />
              <KeyValue label="Issued" value={formatDate(doc.issued_at)} />
              <KeyValue label="Expires" value={formatDate(doc.expires_at)} />
              <KeyValue label="Uploaded" value={formatDate(doc.uploaded_at)} />
              <KeyValue label="Checksum" value={<span className="mono text-2xs">{String(doc.checksum ?? '—').slice(0, 16)}…</span>} />
              <KeyValue label="Storage key" value={<span className="mono text-2xs break-all">{doc.storage_key}</span>} />
            </dl>
          </Card>

          {d.checklist?.length ? (
            <Card>
              <CardHeader title="Checklist links" icon={<FolderOpen className="h-4 w-4" />} />
              <ul className="divide-y divide-line/50">
                {d.checklist.map((c: any) => (
                  <li key={c.id} className="px-4 py-2.5">
                    <p className="text-xs text-ink-dim">{c.item}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <Badge tone={c.status === 'verified' ? 'success' : c.status === 'uploaded' ? 'accent' : c.status === 'missing' ? 'warn' : 'neutral'}>{titleCase(c.status)}</Badge>
                      <Link to={`/app/cases/${c.case_id}`} className="text-2xs text-accent hover:underline">open case</Link>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <InfoNote tone="neutral" title="Audit">
            Every access to this document, extraction run, field confirmation, metadata change and deletion is recorded with actor, role, time and scope.
          </InfoNote>
        </div>
      </div>
    </Page>
  );
}
