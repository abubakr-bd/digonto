import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brain, Check, Database, Download, Globe2, KeyRound, Languages, Lock, Pencil, Plus,
  ShieldCheck, Trash2, UserCog, X,
} from 'lucide-react';
import { useApiQuery, useApiMutation } from '../../lib/hooks';
import { api } from '../../lib/api';
import { Page, PageHeader, LoadingPane, ErrorPane, InfoNote, KeyValue } from '../../components/Page';
import {
  Badge, Button, Card, CardHeader, Checkbox, ConfirmButton, EmptyState, Field, Input, Modal,
  Select, Textarea, useToast,
} from '../../components/ui';
import { formatDate, relativeTime, titleCase } from '../../lib/format';
import { useSession } from '../../lib/session';

const MEMORY_TYPES = ['preference', 'constraint', 'goal', 'context', 'correction'];

export default function Settings() {
  const { user, me, mode, bootMs, refresh, setLanguage, logout } = useSession();
  const { push } = useToast();
  const navigate = useNavigate();

  const memory = useApiQuery<any[]>(['memory'], '/memory');
  const savePrefs = useApiMutation('PATCH', () => '/me/preferences');
  const createMemory = useApiMutation('POST', () => '/memory', [['memory']]);
  const updateMemory = useApiMutation('PATCH', (v: any) => `/memory/${v.id}`, [['memory']]);
  const deleteMemory = useApiMutation('DELETE', (v: any) => `/memory/${v.id}`, [['memory']]);

  const prefs = me?.preferences;
  const [language, setLang] = useState<'en' | 'bn'>(prefs?.language ?? user?.language ?? 'en');
  const [aiEnabled, setAiEnabled] = useState<boolean>(Boolean(prefs?.ai_enabled ?? true));
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(Boolean(prefs?.memory_enabled ?? true));
  const [retentionDays, setRetentionDays] = useState<number>(Number(prefs?.retention_days ?? 365));
  const [prefsDirty, setPrefsDirty] = useState(false);

  const [memoryOpen, setMemoryOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [memoryForm, setMemoryForm] = useState({ type: 'preference', key: '', value: '' });
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setLang(prefs?.language ?? user?.language ?? 'en');
    setAiEnabled(Boolean(prefs?.ai_enabled ?? true));
    setMemoryEnabled(Boolean(prefs?.memory_enabled ?? true));
    setRetentionDays(Number(prefs?.retention_days ?? 365));
    setPrefsDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, prefs?.language, prefs?.ai_enabled, prefs?.memory_enabled, prefs?.retention_days]);

  const updatePref = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPrefsDirty(true);
  };

  const savePreferences = () =>
    savePrefs.mutate(
      { language, aiEnabled, memoryEnabled, retentionDays },
      {
        onSuccess: async () => {
          await refresh();
          setPrefsDirty(false);
          push({ title: 'Preferences saved', description: 'Language, AI and memory settings were updated.', tone: 'success' });
        },
        onError: (e) => push({ title: 'Could not save preferences', description: e.message, tone: 'danger' }),
      },
    );

  const openNewMemory = () => {
    setEditing(null);
    setMemoryForm({ type: 'preference', key: '', value: '' });
    setMemoryOpen(true);
  };

  const openEditMemory = (row: any) => {
    setEditing(row);
    setMemoryForm({ type: row.type, key: row.key, value: row.value });
    setMemoryOpen(true);
  };

  const submitMemory = () => {
    if (memoryForm.key.trim().length < 1 || memoryForm.value.trim().length < 1) return;
    if (editing) {
      updateMemory.mutate(
        { id: editing.id, value: memoryForm.value },
        {
          onSuccess: () => {
            setMemoryOpen(false);
            push({ title: 'Memory corrected', description: 'Your correction overrides the stored value.', tone: 'success' });
          },
          onError: (e) => push({ title: 'Could not update memory', description: e.message, tone: 'danger' }),
        },
      );
    } else {
      createMemory.mutate(
        { type: memoryForm.type, key: memoryForm.key, value: memoryForm.value },
        {
          onSuccess: () => {
            setMemoryOpen(false);
            push({ title: 'Memory added', description: 'Only you can read this record.', tone: 'success' });
          },
          onError: (e) => push({ title: 'Could not add memory', description: e.message, tone: 'danger' }),
        },
      );
    }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const bundle = await api<any>('GET', '/me/export');
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `digonto-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      push({ title: 'Export downloaded', description: 'Your synthetic record bundle was exported as JSON.', tone: 'success' });
    } catch (e: any) {
      push({ title: 'Export failed', description: e.message, tone: 'danger' });
    } finally {
      setExporting(false);
    }
  };

  if (!user) return null;

  return (
    <Page>
      <PageHeader
        eyebrow="Control · Settings"
        title="Settings, privacy and memory"
        description="You control the interface language, whether Digonto Intelligence is enabled, what it may remember, and how your data is exported or deleted."
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Profile" subtitle="Identity comes from the session; role changes are administered separately." icon={<UserCog className="h-4 w-4" />} />
            <div className="p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-accent/30 bg-accent/10 text-sm font-semibold text-accent-light">
                  {(user.fullName ?? 'DG').split(/\s+/).slice(0, 2).map((p) => p[0]).join('')}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
                  <p className="truncate text-xs text-ink-muted">{user.email}</p>
                </div>
                <div className="ml-auto flex flex-wrap justify-end gap-1">
                  <Badge tone="accent">{titleCase(user.role)}</Badge>
                  {user.isDemo ? <Badge tone="warn">Demo account</Badge> : null}
                </div>
              </div>
              <dl className="mt-3 divide-y divide-line/50 border-t border-line/50 pt-1">
                <KeyValue label="Organization" value={user.orgName ?? 'Independent / no organization'} />
                <KeyValue label="Account language" value={user.language === 'bn' ? 'বাংলা (Bangla)' : 'English'} />
                <KeyValue label="Member since" value={formatDate(me?.profile?.created_at)} />
                <KeyValue label="Runtime" value={mode === 'server' ? `Node server · ${bootMs}ms boot` : `Browser WASM · ${bootMs}ms boot`} />
              </dl>
              {me?.profile?.onboarding ? (
                <div className="mt-3 rounded-lg border border-line/70 bg-navy-900 p-3">
                  <p className="label mb-1.5">Onboarding answers</p>
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-2xs leading-relaxed text-ink-muted">
                    {JSON.stringify(me.profile.onboarding, null, 2)}
                  </pre>
                </div>
              ) : null}
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Preferences"
              subtitle="Language and AI controls apply to your account immediately after saving."
              icon={<Globe2 className="h-4 w-4" />}
              action={
                <Button size="sm" variant={prefsDirty ? 'primary' : 'outline'} loading={savePrefs.isPending} disabled={!prefsDirty} onClick={savePreferences}>
                  Save
                </Button>
              }
            />
            <div className="space-y-4 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Interface language" hint="Bangla switches navigation and key journey labels." htmlFor="pref-language">
                  <Select
                    id="pref-language"
                    value={language}
                    onChange={(e) => {
                      const next = e.target.value as 'en' | 'bn';
                      updatePref(setLang)(next);
                      void setLanguage(next);
                    }}
                  >
                    <option value="en">English</option>
                    <option value="bn">বাংলা (Bangla)</option>
                  </Select>
                </Field>
                <Field label="Memory retention" hint="Retention window for memory records and conversation history." htmlFor="pref-retention">
                  <Select id="pref-retention" value={retentionDays} onChange={(e) => updatePref(setRetentionDays)(Number(e.target.value))}>
                    <option value={30}>30 days</option>
                    <option value={90}>90 days</option>
                    <option value={180}>180 days</option>
                    <option value={365}>365 days</option>
                    <option value={730}>730 days</option>
                  </Select>
                </Field>
              </div>
              <div className="space-y-3 rounded-lg border border-line/70 bg-navy-900 p-3">
                <Checkbox
                  checked={aiEnabled}
                  onChange={updatePref(setAiEnabled)}
                  label="Enable Digonto Intelligence"
                  description="The assistant is a SIMULATED rule-based engine grounded in your records. Disabling it hides the assistant panel."
                />
                <Checkbox
                  checked={memoryEnabled}
                  onChange={updatePref(setMemoryEnabled)}
                  label="Allow durable memory"
                  description="When enabled, confirmed preferences and corrections can be stored and shown to you for review. You can edit or delete every record."
                />
              </div>
              <InfoNote tone="accent" icon={<Lock className="h-3.5 w-3.5" />} title="No hidden profiling">
                Memory is limited to records you can see on this page. There is no inferred sensitive-attribute profiling, and the assistant is
                instructed to use only authorized records from your own account.
              </InfoNote>
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Memory records"
              subtitle="Facts the assistant may use. Every entry is editable and deletable."
              icon={<Brain className="h-4 w-4" />}
              action={<Button size="sm" variant="outline" icon={<Plus className="h-3.5 w-3.5" />} onClick={openNewMemory}>Add memory</Button>}
            />
            {memory.isLoading ? (
              <div className="p-4"><LoadingPane rows={2} /></div>
            ) : memory.error ? (
              <div className="p-4"><ErrorPane error={memory.error} onRetry={() => memory.refetch()} /></div>
            ) : (memory.data ?? []).length === 0 ? (
              <div className="p-4">
                <EmptyState icon={<Brain className="h-4 w-4" />} title="No memory records" description="Add a preference or correction to see how durable memory works." />
              </div>
            ) : (
              <ul className="divide-y divide-line/50">
                {(memory.data ?? []).map((m: any) => (
                  <li key={m.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mono text-2xs text-accent-light">{m.key}</span>
                        <Badge tone="neutral">{titleCase(m.type)}</Badge>
                        <Badge tone={m.source === 'user' ? 'success' : 'warn'}>{m.source}</Badge>
                      </div>
                      <p className="mt-1 break-words text-xs leading-relaxed text-ink-dim">{m.value}</p>
                      <p className="mt-0.5 text-2xs text-ink-faint">
                        confidence {Math.round(Number(m.confidence ?? 0) * 100)}% · updated {relativeTime(m.updated_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button onClick={() => openEditMemory(m)} className="rounded p-1 text-ink-faint hover:text-accent" aria-label={`Edit ${m.key}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <ConfirmButton
                        title="Delete memory record"
                        description={`"${m.key}" will be soft-deleted and excluded from assistant context.`}
                        confirmLabel="Delete record"
                        onConfirm={() =>
                          new Promise<void>((resolve, reject) =>
                            deleteMemory.mutate(
                              { id: m.id },
                              {
                                onSuccess: () => {
                                  push({ title: 'Memory deleted', tone: 'success' });
                                  resolve();
                                },
                                onError: (e) => {
                                  push({ title: 'Delete failed', description: e.message, tone: 'danger' });
                                  resolve();
                                },
                              },
                            ),
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </ConfirmButton>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Your data" subtitle="Export or delete the records tied to your account." icon={<Database className="h-4 w-4" />} />
            <div className="space-y-3 p-4">
              <Button variant="outline" className="w-full justify-start" icon={<Download className="h-3.5 w-3.5" />} loading={exporting} onClick={exportData}>
                Export my data (JSON)
              </Button>
              <p className="text-2xs leading-relaxed text-ink-faint">
                The export bundles your profile, journey, cases, documents, career, learning, housing, AI conversations and memory records.
                Passwords and session tokens are excluded.
              </p>
              <div className="border-t border-line/60 pt-3">
                <ConfirmButton
                  title="Delete this account?"
                  description="The profile is marked deleted and all sessions are revoked. In this synthetic demo, records are retained for judge review."
                  confirmLabel="Delete account"
                  onConfirm={async () => {
                    await api('DELETE', '/me');
                    await logout();
                    push({ title: 'Account marked deleted', description: 'Sessions were revoked.', tone: 'success' });
                    navigate('/');
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete account
                </ConfirmButton>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Security posture" icon={<ShieldCheck className="h-4 w-4" />} />
            <ul className="space-y-2 p-4 text-xs leading-relaxed text-ink-muted">
              <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> Sessions are server-issued, hashed at rest and expire after 12 hours.</li>
              <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> Role checks and organization scoping run in the API layer, not only in the UI.</li>
              <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> Every consequential action creates an audit event.</li>
              <li className="flex items-start gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" /> Passwords use scrypt on the Node runtime; demo sessions never expose password hashes.</li>
            </ul>
          </Card>

          <Card>
            <CardHeader title="Language & access" icon={<Languages className="h-4 w-4" />} />
            <div className="space-y-2 p-4">
              <Button
                variant={user.language === 'bn' ? 'primary' : 'outline'}
                size="sm"
                className="w-full justify-between"
                onClick={() => setLanguage(user.language === 'bn' ? 'en' : 'bn')}
              >
                {user.language === 'bn' ? 'বাংলা active — switch to English' : 'English active — switch to Bangla'}
                <Languages className="h-3.5 w-3.5" />
              </Button>
              <p className="text-2xs leading-relaxed text-ink-faint">
                Navigation, stage names and key journey labels switch language. Content generated by the assistant remains in the language of your
                prompt.
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Demo limitations" icon={<KeyRound className="h-4 w-4" />} />
            <p className="p-4 text-2xs leading-relaxed text-ink-muted">
              This is a synthetic demonstration. No real identity verification, payment, hosted AI or live listings are connected. Do not enter real
              personal, immigration or financial data.
            </p>
          </Card>
        </div>
      </div>

      <Modal
        open={memoryOpen}
        onClose={() => setMemoryOpen(false)}
        title={editing ? 'Correct a memory record' : 'Add a memory record'}
        description={editing ? 'A user correction replaces the stored value and raises its confidence to 100%.' : 'Stored only for your profile and shown to you for review.'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setMemoryOpen(false)}><X className="h-3.5 w-3.5" /> Cancel</Button>
            <Button
              variant="primary"
              loading={createMemory.isPending || updateMemory.isPending}
              disabled={memoryForm.key.trim().length < 1 || memoryForm.value.trim().length < 1}
              onClick={submitMemory}
            >
              {editing ? 'Save correction' : 'Add record'}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {!editing ? (
            <>
              <Field label="Type" htmlFor="mem-type">
                <Select id="mem-type" value={memoryForm.type} onChange={(e) => setMemoryForm({ ...memoryForm, type: e.target.value })}>
                  {MEMORY_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
                </Select>
              </Field>
              <Field label="Key" required htmlFor="mem-key" hint="A short label, for example 'preferred city'.">
                <Input id="mem-key" value={memoryForm.key} onChange={(e) => setMemoryForm({ ...memoryForm, key: e.target.value })} maxLength={80} placeholder="preferred city" />
              </Field>
            </>
          ) : (
            <Field label="Key" htmlFor="mem-key-readonly">
              <Input id="mem-key-readonly" value={memoryForm.key} readOnly disabled />
            </Field>
          )}
          <Field label="Value" required htmlFor="mem-value">
            <Textarea id="mem-value" value={memoryForm.value} onChange={(e) => setMemoryForm({ ...memoryForm, value: e.target.value })} maxLength={1000} placeholder="Toronto, ideally near transit" />
          </Field>
        </div>
      </Modal>
    </Page>
  );
}
