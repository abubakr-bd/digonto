import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight, Bot, ChevronDown, ChevronRight, History, Info, Loader2, MessageSquarePlus,
  Send, Sparkles, Trash2, X, ShieldQuestion, Database, CheckCircle2, Clock,
} from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, EmptyState, useToast } from './ui';
import { Markdown } from './Markdown';
import { cn, relativeTime } from '../lib/format';
import { useSession } from '../lib/session';

interface Source {
  title: string;
  source: string;
  url: string;
  verified_at: string | null;
  jurisdiction?: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  agent_slug?: string | null;
  sources?: Source[];
  context?: { contextUsed?: string[]; steps?: string[] };
  confidence?: number | null;
  approval_id?: string | null;
  created_at: string;
}

const SUGGESTIONS = [
  'What should I do next?',
  'Which documents are missing?',
  'Help me prepare for an interview',
  'Improve my CV',
  'Create a 30-day English plan',
  'Find housing support',
  'What benefits can I look at?',
  'Summarize my progress',
];

const AGENT_LABEL: Record<string, string> = {
  immigration_case: 'Immigration Case Agent',
  career: 'Career Agent',
  credential: 'Credential Agent',
  language: 'Language Agent',
  housing: 'Housing Agent',
  benefits: 'Benefits Agent',
  community_case_manager: 'Community & Case Manager',
};

export function AIPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { user } = useSession();
  const { push } = useToast();
  const [conversations, setConversations] = useState<any[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [stage, setStage] = useState<string>('');
  const [showHistory, setShowHistory] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, 'sources' | 'context' | null>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const loadConversations = useCallback(async () => {
    try {
      const rows = await api<any[]>('GET', '/ai/conversations');
      setConversations(rows);
      return rows;
    } catch {
      return [];
    }
  }, []);

  const openConversation = useCallback(async (id: string) => {
    try {
      const res = await api<any>('GET', `/ai/conversations/${id}`);
      setConversationId(id);
      setMessages(
        res.messages.map((m: any) => ({
          ...m,
          sources: m.sources ?? [],
          context: m.context ?? {},
        })),
      );
      setShowHistory(false);
    } catch (e: any) {
      push({ title: 'Could not open conversation', description: e.message, tone: 'danger' });
    }
  }, [push]);

  useEffect(() => {
    if (!open || !user) return;
    (async () => {
      const rows = await loadConversations();
      if (rows.length && !conversationId) {
        const latest = rows[0];
        if (latest.message_count > 0) await openConversation(latest.id);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { prompt?: string; send?: boolean };
      if (!detail?.prompt) return;
      setInput(detail.prompt);
      if (detail.send) void send(detail.prompt);
      else setTimeout(() => inputRef.current?.focus(), 60);
    };
    window.addEventListener('digonto:ask', handler as EventListener);
    return () => window.removeEventListener('digonto:ask', handler as EventListener);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversationId, sending]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, sending, stage]);

  async function send(text?: string) {
    const message = (text ?? input).trim();
    if (!message || sending) return;
    setInput('');
    setSending(true);
    setMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, role: 'user', content: message, created_at: new Date().toISOString() },
    ]);
    setStage('Detecting intent');
    const stageTimer = setInterval(() => {
      setStage((s) =>
        s === 'Detecting intent'
          ? 'Checking permissions and retrieving authorized context'
          : s === 'Checking permissions and retrieving authorized context'
            ? 'Selecting agent and retrieving trusted knowledge'
            : 'Validating sources and policy',
      );
    }, 420);
    try {
      const res = await api<any>('POST', '/ai/chat', { message, conversationId: conversationId ?? undefined });
      setConversationId(res.conversationId);
      setMessages(
        res.messages.map((m: any) => ({ ...m, sources: m.sources ?? [], context: m.context ?? {} })),
      );
      void loadConversations();
      if (res.result?.status === 'awaiting_approval') {
        push({ title: 'Approval required', description: 'The agent proposed an action that needs your approval before it is applied.', tone: 'warn' });
      }
    } catch (e: any) {
      push({ title: 'Assistant unavailable', description: e.message, tone: 'danger' });
      setMessages((prev) => prev.filter((m) => !m.id.startsWith('local-')));
    } finally {
      clearInterval(stageTimer);
      setStage('');
      setSending(false);
    }
  }

  async function startNew() {
    setConversationId(null);
    setMessages([]);
    setInput('');
    inputRef.current?.focus();
  }

  async function clearConversation() {
    if (!conversationId) return;
    await api('POST', `/ai/conversations/${conversationId}/clear`);
    setMessages([]);
    void loadConversations();
    push({ title: 'Conversation cleared', description: 'Messages were deleted from this conversation.', tone: 'success' });
  }

  async function deleteConversation(id: string) {
    await api('DELETE', `/ai/conversations/${id}`);
    if (id === conversationId) await startNew();
    void loadConversations();
    push({ title: 'Conversation deleted', tone: 'success' });
  }

  const activeTitle = useMemo(() => conversations.find((c) => c.id === conversationId)?.title, [conversations, conversationId]);

  if (!open) return null;

  return (
    <aside
      className="flex h-full w-full flex-col border-l border-line bg-navy-900 lg:w-[380px] xl:w-[410px]"
      aria-label="Digonto Intelligence assistant"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-accent/30 bg-accent/10">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.8125rem] font-semibold text-ink">Digonto Intelligence</p>
            <p className="truncate text-2xs text-ink-faint">SIMULATED · rule-based orchestration</p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setShowHistory((v) => !v)}
            className="rounded-md p-1.5 text-ink-muted hover:bg-navy-700 hover:text-ink"
            aria-label="Conversation history"
            title="History"
          >
            <History className="h-4 w-4" />
          </button>
          <button onClick={startNew} className="rounded-md p-1.5 text-ink-muted hover:bg-navy-700 hover:text-ink" aria-label="New conversation" title="New conversation">
            <MessageSquarePlus className="h-4 w-4" />
          </button>
          <button onClick={onClose} className="rounded-md p-1.5 text-ink-muted hover:bg-navy-700 hover:text-ink" aria-label="Close assistant">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showHistory ? (
        <div className="border-b border-line bg-navy-850 p-2">
          <p className="label px-1 pb-1.5">Conversations</p>
          {conversations.length === 0 ? (
            <p className="px-1 py-2 text-xs text-ink-muted">No saved conversations yet.</p>
          ) : (
            <ul className="max-h-52 space-y-1 overflow-y-auto">
              {conversations.map((c) => (
                <li key={c.id} className="flex items-center gap-1">
                  <button
                    onClick={() => openConversation(c.id)}
                    className={cn(
                      'flex-1 truncate rounded-md px-2 py-1.5 text-left text-xs',
                      c.id === conversationId ? 'bg-accent/10 text-accent-light' : 'text-ink-dim hover:bg-navy-700',
                    )}
                  >
                    {c.title}
                    <span className="ml-1 text-2xs text-ink-faint">· {relativeTime(c.updated_at)}</span>
                  </button>
                  <button
                    onClick={() => deleteConversation(c.id)}
                    className="rounded p-1 text-ink-faint hover:text-danger"
                    aria-label={`Delete conversation ${c.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 border-b border-line/60 bg-navy-850/50 px-3.5 py-1.5">
        <span className="truncate text-2xs text-ink-faint">{activeTitle ?? 'New conversation'}</span>
        <div className="flex items-center gap-1">
          {conversationId ? (
            <button onClick={clearConversation} className="rounded px-1.5 py-0.5 text-2xs text-ink-faint hover:text-danger">
              Clear
            </button>
          ) : null}
          <span className="inline-flex items-center gap-1 text-2xs text-ink-faint">
            <Database className="h-3 w-3" /> scoped to your records
          </span>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-3.5 py-4">
        {messages.length === 0 && !sending ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-navy-850 p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5">
                <Bot className="h-3.5 w-3.5 text-accent" />
                <p className="text-[0.8125rem] font-semibold text-ink">
                  {user ? `Hello, ${user.fullName.split(' ')[0]}.` : 'Hello.'}
                </p>
              </div>
              <p className="text-xs leading-relaxed text-ink-muted">
                I answer from your own journey, cases, documents, career and learning records — and I say when something is general information rather than a confirmed fact.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1">
                <Badge tone="warn">SIMULATED</Badge>
                <Badge tone="accent">Sources shown</Badge>
                <Badge tone="neutral">Bangla / English</Badge>
              </div>
            </div>
            <div>
              <p className="label mb-2">Try</p>
              <div className="flex flex-col gap-1.5">
                {SUGGESTIONS.slice(0, 6).map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="group flex items-center justify-between gap-2 rounded-lg border border-line/70 bg-navy-850 px-2.5 py-2 text-left text-xs text-ink-dim transition-colors hover:border-accent/40 hover:text-ink"
                  >
                    {s}
                    <ChevronRight className="h-3.5 w-3.5 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {messages.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-xl rounded-br-sm border border-accent/25 bg-accent/10 px-3 py-2 text-[0.8125rem] leading-relaxed text-ink">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={m.id} className="space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Bot className="h-3 w-3 text-accent" />
                <span className="text-2xs font-medium text-ink-muted">{AGENT_LABEL[m.agent_slug ?? ''] ?? 'Digonto Intelligence'}</span>
                <span className="text-2xs text-ink-faint">· {relativeTime(m.created_at)}</span>
              </div>
              <div className="rounded-xl rounded-tl-sm border border-line bg-navy-850 px-3 py-2.5">
                <Markdown text={m.content} className="prose-digonto text-[0.8125rem]" />
              </div>

              {m.sources && m.sources.length > 0 ? (
                <div>
                  <button
                    onClick={() => setExpanded((p) => ({ ...p, [m.id]: p[m.id] === 'sources' ? null : 'sources' }))}
                    className="flex items-center gap-1 text-2xs text-ink-faint hover:text-accent"
                  >
                    <ChevronDown className={cn('h-3 w-3 transition-transform', expanded[m.id] === 'sources' && 'rotate-180')} />
                    {m.sources.length} source{m.sources.length > 1 ? 's' : ''}
                  </button>
                  {expanded[m.id] === 'sources' ? (
                    <ul className="mt-1.5 space-y-1.5 rounded-lg border border-line/70 bg-navy-900 p-2">
                      {m.sources.map((s, i) => (
                        <li key={i} className="text-2xs leading-relaxed">
                          <span className="font-medium text-ink-dim">{s.title}</span>
                          <span className="text-ink-faint"> — {s.source}</span>
                          {s.verified_at ? <span className="text-ink-faint"> · checked {relativeTime(s.verified_at)}</span> : null}
                          {s.url ? (
                            <a href={s.url} target="_blank" rel="noreferrer noopener" className="ml-1 inline-flex items-center gap-0.5 text-accent hover:underline">
                              open <ArrowUpRight className="h-2.5 w-2.5" />
                            </a>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                {typeof m.confidence === 'number' ? (
                  <span className="inline-flex items-center gap-1 text-2xs text-ink-faint">
                    <span className="h-1 w-10 overflow-hidden rounded-full bg-navy-700">
                      <span className="block h-full rounded-full bg-accent/70" style={{ width: `${Math.round(m.confidence * 100)}%` }} />
                    </span>
                    {Math.round(m.confidence * 100)}% confidence
                  </span>
                ) : null}
                {m.context?.contextUsed?.length ? (
                  <button
                    onClick={() => setExpanded((p) => ({ ...p, [m.id]: p[m.id] === 'context' ? null : 'context' }))}
                    className="inline-flex items-center gap-1 text-2xs text-ink-faint hover:text-accent"
                  >
                    <Info className="h-3 w-3" /> context used
                  </button>
                ) : null}
                {m.approval_id ? (
                  <button onClick={() => navigate('/app/approvals')} className="inline-flex items-center gap-1 text-2xs text-warn hover:underline">
                    <Clock className="h-3 w-3" /> approval pending
                  </button>
                ) : null}
              </div>

              {expanded[m.id] === 'context' && m.context?.contextUsed?.length ? (
                <div className="rounded-lg border border-line/70 bg-navy-900 p-2">
                  <p className="label mb-1">Authorized context</p>
                  <ul className="space-y-0.5">
                    {m.context.contextUsed.map((c) => (
                      <li key={c} className="text-2xs text-ink-muted">· {c}</li>
                    ))}
                  </ul>
                  {m.context.steps?.length ? (
                    <>
                      <p className="label mb-1 mt-2">Pipeline</p>
                      <ol className="space-y-0.5">
                        {m.context.steps.map((s) => (
                          <li key={s} className="mono text-2xs text-ink-faint">{s}</li>
                        ))}
                      </ol>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          ),
        )}

        {sending ? (
          <div className="rounded-xl border border-line bg-navy-850 p-3">
            <div className="flex items-center gap-2 text-xs text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
              {stage || 'Working…'}
            </div>
            <div className="mt-2 space-y-1">
              {['Intent', 'Permission', 'Context', 'Agent', 'Knowledge', 'Validate'].map((s, i) => (
                <div key={s} className="flex items-center gap-1.5 text-2xs text-ink-faint">
                  <CheckCircle2 className={cn('h-2.5 w-2.5', i < 3 ? 'text-accent' : 'text-ink-faint/40')} />
                  {s}
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="border-t border-line bg-navy-900 p-2.5">
        <div className="rounded-xl border border-line bg-navy-850 p-1.5 focus-within:border-accent/50">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={2}
            placeholder="Ask about your next step, documents, career…"
            aria-label="Message Digonto Intelligence"
            className="w-full resize-none bg-transparent px-2 py-1.5 text-[0.8125rem] leading-relaxed text-ink placeholder:text-ink-faint focus:outline-none"
          />
          <div className="flex items-center justify-between px-1 pb-0.5">
            <span className="inline-flex items-center gap-1 text-2xs text-ink-faint">
              <ShieldQuestion className="h-3 w-3" /> No legal advice · sources shown
            </span>
            <Button size="sm" variant="primary" onClick={() => send()} disabled={!input.trim() || sending} aria-label="Send message">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
