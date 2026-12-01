import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, ChevronDown, ChevronLeft, ChevronRight, Command, Gavel, LayoutGrid, LogOut, Menu, Search,
  Sparkles, UserCog, X, Circle, ShieldCheck, RefreshCw, Languages, Wifi, WifiOff, PanelRightClose, PanelRightOpen,
} from 'lucide-react';
import { APP_NAV, PUBLIC_ROUTES } from '../lib/nav';
import { cn, initials, relativeTime } from '../lib/format';
import { useSession } from '../lib/session';
import { api } from '../lib/api';
import { Avatar, Badge, Button, useToast } from './ui';
import { AIPanel } from './AIPanel';

const ROLE_LABEL: Record<string, string> = {
  immigrant: 'Immigrant',
  professional: 'Authorized Professional',
  case_worker: 'Nonprofit Case Worker',
  recruiter: 'Recruiter / Employer',
  org_admin: 'Organization Admin',
  platform_admin: 'Platform Admin',
  demo: 'Demo User',
};

function useTabs() {
  const location = useLocation();
  const [tabs, setTabs] = useState<Array<{ path: string; label: string }>>([]);

  const labelFor = (path: string) => {
    for (const group of APP_NAV) {
      for (const item of group.items) {
        if (item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`)) return item.label;
      }
    }
    if (path.startsWith('/app/cases/')) return 'Case detail';
    if (path.startsWith('/app/documents/')) return 'Document';
    return 'Workspace';
  };

  useEffect(() => {
    if (!location.pathname.startsWith('/app')) return;
    setTabs((prev) => {
      const exists = prev.find((t) => t.path === location.pathname);
      if (exists) return prev;
      const next = [...prev, { path: location.pathname, label: labelFor(location.pathname) }];
      return next.slice(-7);
    });
  }, [location.pathname]);

  return { tabs, setTabs };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, me, meta, logout, loginDemo, mode, setLanguage } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const { push } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(true);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const { tabs, setTabs } = useTabs();

  const unread = notifications.filter((n) => !n.read_at).length;

  const loadNotifications = async () => {
    try {
      setNotifications(await api<any[]>('GET', '/notifications'));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAiOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
    setUserMenu(false);
  }, [location.pathname]);

  const nav = useMemo(
    () =>
      APP_NAV.map((group) => ({
        ...group,
        items: group.items.filter((i) => !i.roles || (user && i.roles.includes(user.role))),
      })).filter((g) => g.items.length > 0),
    [user],
  );
  const bn = user?.language === 'bn';

  const closeTab = (path: string) => {
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.path === path);
      const next = prev.filter((t) => t.path !== path);
      if (location.pathname === path && next.length) {
        const target = next[Math.max(0, idx - 1)] ?? next[0];
        navigate(target.path);
      } else if (!next.length) {
        navigate('/app');
      }
      return next;
    });
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-navy-950">
      {user?.isDemo ? (
        <div className="flex items-center justify-center gap-2 border-b border-accent/20 bg-accent/[0.06] px-3 py-1 text-2xs text-accent-light">
          <Circle className="h-1.5 w-1.5 fill-current" />
          Synthetic demo session — seeded records are labelled. Actions you take are recorded in the audit trail.
          <Link to="/demo-user" className="underline decoration-accent/40 underline-offset-2 hover:decoration-accent">
            Guided walkthrough
          </Link>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-line bg-navy-900 transition-transform lg:static lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full',
            collapsed && 'lg:w-[68px]',
          )}
          aria-label="Primary navigation"
        >
          <div className="flex h-14 items-center justify-between gap-2 border-b border-line px-3">
            <Link to="/" className="flex min-w-0 items-center gap-2" aria-label="Digonto home">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-accent/40 bg-accent/10">
                <span className="text-sm font-bold text-accent">D</span>
              </span>
              {!collapsed ? (
                <span className="min-w-0">
                  <span className="block text-[0.9375rem] font-semibold leading-none tracking-tight text-ink">Digonto</span>
                  <span className="mt-0.5 block truncate text-2xs text-ink-faint">Immigrant success OS</span>
                </span>
              ) : null}
            </Link>
            <button
              className="rounded-md p-1 text-ink-muted hover:bg-navy-700 hover:text-ink lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!collapsed && me?.journey ? (
            <div className="border-b border-line/60 px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="label">Stage</span>
                <span className="mono text-2xs text-accent-light">{me.journey.progress ?? 0}%</span>
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-ink-dim">
                {meta?.stages.find((s) => s.key === me.journey.stage_key)?.name ?? 'Not set'}
              </p>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-navy-700">
                <div className="h-full rounded-full bg-accent" style={{ width: `${me.journey.progress ?? 0}%` }} />
              </div>
            </div>
          ) : null}

          <nav className="flex-1 overflow-y-auto px-2 py-2">
            {nav.map((group) => (
              <div key={group.group} className="mb-3">
                {!collapsed ? <p className="label px-2 pb-1">{bn ? group.groupBn : group.group}</p> : null}
                <ul className="space-y-0.5">
                  {group.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.8125rem] transition-colors',
                            isActive
                              ? 'bg-accent/10 font-medium text-accent-light'
                              : 'text-ink-muted hover:bg-navy-800 hover:text-ink',
                            collapsed && 'justify-center px-0',
                          )
                        }
                        title={collapsed ? (bn ? item.labelBn ?? item.label : item.label) : undefined}
                      >
                        {({ isActive }) => (
                          <>
                            <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-accent' : 'text-ink-faint group-hover:text-ink-dim')} />
                            {!collapsed ? <span className="truncate">{bn ? item.labelBn ?? item.label : item.label}</span> : null}
                            {!collapsed && isActive ? <span className="ml-auto h-1 w-1 rounded-full bg-accent" /> : null}
                          </>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="border-t border-line p-2">
            <Link
              to="/presentation"
              className={cn(
                'mb-1 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.8125rem] text-ink-muted hover:bg-navy-800 hover:text-ink',
                collapsed && 'justify-center px-0',
              )}
              title="Judge Hub"
            >
              <Gavel className="h-4 w-4 text-ink-faint" />
              {!collapsed ? <span>Judge Hub</span> : null}
            </Link>
            <button
              onClick={() => setCollapsed((v) => !v)}
              className={cn(
                'hidden w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.8125rem] text-ink-faint hover:bg-navy-800 hover:text-ink lg:flex',
                collapsed && 'justify-center px-0',
              )}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              {!collapsed ? <span>Collapse</span> : null}
            </button>

            <div className={cn('mt-1 rounded-lg border border-line/70 bg-navy-850 p-1.5', collapsed && 'px-1')}>
              <div className="flex items-center gap-2">
                <Avatar name={user?.fullName} className="h-7 w-7" />
                {!collapsed ? (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-ink">{user?.fullName ?? 'Guest'}</p>
                    <p className="truncate text-2xs text-ink-faint">{ROLE_LABEL[user?.role ?? ''] ?? 'Not signed in'}</p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </aside>

        {sidebarOpen ? <div className="fixed inset-0 z-40 bg-navy-950/70 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden /> : null}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-navy-900/80 px-3 backdrop-blur">
            <button className="rounded-md p-1.5 text-ink-muted hover:bg-navy-700 hover:text-ink lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
              <Menu className="h-4.5 w-4.5" />
            </button>

            <button
              onClick={() => setPaletteOpen(true)}
              className="flex h-8 min-w-0 flex-1 max-w-md items-center gap-2 rounded-lg border border-line bg-navy-850 px-2.5 text-left text-xs text-ink-faint hover:border-line-strong hover:text-ink-muted"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="truncate">Search or jump to…</span>
              <span className="ml-auto hidden items-center gap-0.5 sm:flex">
                <span className="kbd">Ctrl</span>
                <span className="kbd">K</span>
              </span>
            </button>

            <div className="ml-auto flex items-center gap-1">
              <button
                onClick={() => setLanguage(user?.language === 'bn' ? 'en' : 'bn')}
                className="hidden h-8 items-center gap-1 rounded-lg border border-line px-2 text-2xs font-medium text-ink-muted hover:text-ink sm:flex"
                title="Switch interface language (Bangla labels for key journeys)"
              >
                <Languages className="h-3.5 w-3.5" />
                {user?.language === 'bn' ? 'বাংলা' : 'EN'}
              </button>

              <div className="relative">
                <button
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    if (!notifOpen) void loadNotifications();
                  }}
                  className="relative rounded-lg p-2 text-ink-muted hover:bg-navy-700 hover:text-ink"
                  aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
                >
                  <Bell className="h-4 w-4" />
                  {unread > 0 ? (
                    <span className="absolute right-1 top-1 flex h-3.5 min-w-[0.875rem] items-center justify-center rounded-full bg-danger px-1 text-[0.5625rem] font-bold text-navy-950">
                      {unread}
                    </span>
                  ) : null}
                </button>
                {notifOpen ? (
                  <div className="absolute right-0 z-50 mt-1 w-[min(90vw,22rem)] overflow-hidden rounded-xl border border-line bg-navy-850 shadow-pop animate-fade-up">
                    <div className="flex items-center justify-between border-b border-line px-3 py-2">
                      <p className="text-xs font-semibold text-ink">Notifications</p>
                      <button
                        onClick={async () => {
                          await api('POST', '/notifications/read-all');
                          void loadNotifications();
                        }}
                        className="text-2xs text-accent hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <ul className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <li className="px-3 py-6 text-center text-xs text-ink-muted">No notifications.</li>
                      ) : (
                        notifications.map((n) => (
                          <li key={n.id} className={cn('border-b border-line/50 px-3 py-2', !n.read_at && 'bg-accent/[0.04]')}>
                            <button
                              onClick={async () => {
                                await api('POST', `/notifications/${n.id}/read`);
                                void loadNotifications();
                                if (n.href) navigate(n.href);
                              }}
                              className="block w-full text-left"
                            >
                              <div className="flex items-start gap-2">
                                <span
                                  className={cn(
                                    'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                                    n.severity === 'critical' || n.severity === 'warning'
                                      ? 'bg-warn'
                                      : n.severity === 'success'
                                        ? 'bg-ok'
                                        : 'bg-accent',
                                  )}
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-ink">{n.title}</p>
                                  {n.body ? <p className="mt-0.5 text-2xs leading-relaxed text-ink-muted">{n.body}</p> : null}
                                  <p className="mt-0.5 text-2xs text-ink-faint">{relativeTime(n.created_at)}</p>
                                </div>
                              </div>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                ) : null}
              </div>

              <button
                onClick={() => setAiOpen((v) => !v)}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-lg border px-2 text-2xs font-medium transition-colors',
                  aiOpen ? 'border-accent/40 bg-accent/10 text-accent-light' : 'border-line text-ink-muted hover:text-ink',
                )}
                aria-pressed={aiOpen}
                title="Toggle Digonto Intelligence (Ctrl+J)"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Intelligence</span>
                {aiOpen ? <PanelRightClose className="h-3 w-3" /> : <PanelRightOpen className="h-3 w-3" />}
              </button>

              <div className="relative">
                <button
                  onClick={() => setUserMenu((v) => !v)}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-line px-1.5 hover:bg-navy-700"
                  aria-label="Account menu"
                >
                  <Avatar name={user?.fullName} className="h-6 w-6 text-2xs" />
                  <ChevronDown className="h-3 w-3 text-ink-faint" />
                </button>
                {userMenu ? (
                  <div className="absolute right-0 z-50 mt-1 w-64 overflow-hidden rounded-xl border border-line bg-navy-850 shadow-pop animate-fade-up">
                    <div className="border-b border-line px-3 py-2.5">
                      <p className="truncate text-xs font-medium text-ink">{user?.fullName}</p>
                      <p className="truncate text-2xs text-ink-faint">{user?.email}</p>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <Badge tone="accent">{ROLE_LABEL[user?.role ?? '']}</Badge>
                        {user?.orgName ? <Badge tone="neutral">{user.orgName}</Badge> : null}
                      </div>
                    </div>
                    <div className="border-b border-line px-2 py-2">
                      <p className="label px-1 pb-1">Switch demo persona</p>
                      <div className="grid grid-cols-1 gap-0.5">
                        {meta?.demoAccounts.map((a) => (
                          <button
                            key={a.persona}
                            onClick={async () => {
                              await loginDemo(a.persona);
                              setUserMenu(false);
                              navigate('/app');
                              push({ title: 'Switched persona', description: a.label, tone: 'success' });
                            }}
                            className={cn(
                              'flex items-center gap-1.5 rounded px-1.5 py-1 text-left text-2xs',
                              user?.role === a.persona ? 'bg-accent/10 text-accent-light' : 'text-ink-muted hover:bg-navy-700 hover:text-ink',
                            )}
                          >
                            <UserCog className="h-3 w-3" /> {a.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="p-1">
                      <Link to="/app/settings" className="flex items-center gap-2 rounded px-2 py-1.5 text-2xs text-ink-muted hover:bg-navy-700 hover:text-ink">
                        <ShieldCheck className="h-3.5 w-3.5" /> Settings & privacy
                      </Link>
                      <button
                        onClick={async () => {
                          await logout();
                          navigate('/');
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-2xs text-ink-muted hover:bg-navy-700 hover:text-danger"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign out
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          {/* Tab strip — browser-inspired workspace navigation */}
          <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line bg-navy-950/60 px-2">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
              {tabs.map((t) => (
                <div
                  key={t.path}
                  className={cn(
                    'group flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 text-2xs transition-colors',
                    location.pathname === t.path
                      ? 'border-line bg-navy-800 text-ink'
                      : 'border-transparent text-ink-faint hover:bg-navy-800/60 hover:text-ink-muted',
                  )}
                >
                  <button onClick={() => navigate(t.path)} className="max-w-[10rem] truncate">
                    {t.label}
                  </button>
                  <button
                    onClick={() => closeTab(t.path)}
                    className="rounded p-0.5 opacity-0 transition-opacity hover:bg-navy-600 group-hover:opacity-100"
                    aria-label={`Close ${t.label} tab`}
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
              {tabs.length === 0 ? <span className="px-1 text-2xs text-ink-faint">Workspace</span> : null}
            </div>
            <Link
              to="/demo-user"
              className="hidden shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-2xs text-ink-faint hover:text-accent sm:flex"
            >
              <LayoutGrid className="h-3 w-3" /> Demo walkthrough
            </Link>
          </div>

          <div className="flex min-h-0 flex-1">
            <main className="min-w-0 flex-1 overflow-y-auto" id="main-content">
              {children}
            </main>
            <div className="hidden lg:block">{aiOpen ? <AIPanel open={aiOpen} onClose={() => setAiOpen(false)} /> : null}</div>
          </div>

          {/* Status bar */}
          <div className="flex h-6 shrink-0 items-center gap-3 border-t border-line bg-navy-900 px-3 text-2xs text-ink-faint">
            <span className="inline-flex items-center gap-1">
              {mode === 'server' ? <Wifi className="h-2.5 w-2.5 text-ok" /> : <WifiOff className="h-2.5 w-2.5 text-warn" />}
              {mode === 'server' ? 'Server runtime · node:sqlite' : 'Local runtime · SQLite (WASM)'}
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <Circle className="h-1.5 w-1.5 fill-warn text-warn" /> AI: simulated rule-based engine
            </span>
            <span className="ml-auto hidden items-center gap-1 md:inline-flex">
              <Command className="h-2.5 w-2.5" /> Ctrl+K palette · Ctrl+J assistant
            </span>
          </div>
        </div>
      </div>

      {/* Mobile AI overlay */}
      {aiOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <div className="absolute inset-0 bg-navy-950/70" onClick={() => setAiOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 right-0 w-full max-w-md">
            <AIPanel open={aiOpen} onClose={() => setAiOpen(false)} />
          </div>
        </div>
      ) : null}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onAsk={(p) => { setAiOpen(true); setTimeout(() => window.dispatchEvent(new CustomEvent('digonto:ask', { detail: { prompt: p } })), 120); }} />
    </div>
  );
}

function CommandPalette({ open, onClose, onAsk }: { open: boolean; onClose: () => void; onAsk: (prompt: string) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => {
    const app = APP_NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })));
    const pub = PUBLIC_ROUTES.map((r) => ({ to: r.to, label: r.label, icon: r.icon, group: 'Judge routes' }));
    const actions = [
      { to: '__ask', label: 'Ask Digonto: What should I do next?', icon: Sparkles, group: 'Actions' },
      { to: '/demo-user', label: 'Start the guided demo walkthrough', icon: LayoutGrid, group: 'Actions' },
    ];
    const all = [...app, ...pub, ...actions];
    if (!query.trim()) return all.slice(0, 12);
    const n = query.toLowerCase();
    return all.filter((i) => `${i.label} ${i.group}`.toLowerCase().includes(n)).slice(0, 12);
  }, [query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-[12vh]">
      <div className="absolute inset-0 bg-navy-950/80 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Command palette" className="relative z-10 w-full max-w-lg overflow-hidden rounded-xl border border-line bg-navy-850 shadow-pop animate-fade-up">
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <Search className="h-4 w-4 text-ink-faint" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIndex((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[index]) {
                const item = items[index];
                if (item.to === '__ask') onAsk('What should I do next?');
                else navigate(item.to);
                onClose();
              } else if (e.key === 'Escape') onClose();
            }}
            placeholder="Jump to a page, route or action…"
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-faint focus:outline-none"
          />
          <span className="kbd">Esc</span>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-1">
          {items.length === 0 ? <li className="px-3 py-6 text-center text-xs text-ink-muted">No matches.</li> : null}
          {items.map((item, i) => (
            <li key={`${item.to}-${item.label}`}>
              <button
                onMouseEnter={() => setIndex(i)}
                onClick={() => {
                  if (item.to === '__ask') onAsk('What should I do next?');
                  else navigate(item.to);
                  onClose();
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[0.8125rem]',
                  i === index ? 'bg-accent/10 text-accent-light' : 'text-ink-dim hover:bg-navy-800',
                )}
              >
                <item.icon className="h-4 w-4 shrink-0 opacity-70" />
                <span className="truncate">{item.label}</span>
                <span className="ml-auto shrink-0 text-2xs text-ink-faint">{item.group}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
