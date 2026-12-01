import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { getRuntime, getToken, setToken, type RuntimeMode } from './runtime';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  orgId: string | null;
  orgName: string | null;
  language: 'en' | 'bn';
  isDemo: boolean;
}

export interface Meta {
  stages: Array<{ key: string; name: string; nameBn: string; description: string; order: number }>;
  integrations: Array<{ key: string; name: string; status: string; fallback: string }>;
  demoAccounts: Array<{ persona: string; label: string; email: string }>;
  demoPassword: string | null;
  runtime: string;
  aiLabel: string;
}

interface SessionState {
  ready: boolean;
  bootError: string | null;
  mode: RuntimeMode;
  bootMs: number;
  user: SessionUser | null;
  me: any | null;
  meta: Meta | null;
  login: (email: string, password: string) => Promise<void>;
  loginDemo: (persona: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setLanguage: (lang: 'en' | 'bn') => Promise<void>;
}

const Ctx = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const [mode, setMode] = useState<RuntimeMode>('local');
  const [bootMs, setBootMs] = useState(0);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [me, setMe] = useState<any | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);

  const loadSession = useCallback(async () => {
    const res = await api<any>('GET', '/auth/session');
    if (res?.user) {
      setUser(res.user);
      setMe(res);
    } else {
      setUser(null);
      setMe(null);
    }
    return res;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rt = await getRuntime();
        if (cancelled) return;
        setMode(rt.mode);
        setBootMs(Math.round(rt.bootMs));
        const metaRes = await api<Meta>('GET', '/meta');
        if (cancelled) return;
        setMeta(metaRes);
        await loadSession();
      } catch (e: any) {
        if (!cancelled) setBootError(e?.message ?? 'Failed to start the Digonto runtime.');
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api<any>('POST', '/auth/login', { email, password });
      setToken(res.token);
      await loadSession();
    },
    [loadSession],
  );

  const loginDemo = useCallback(
    async (persona: string) => {
      const res = await api<any>('POST', '/auth/demo', { persona });
      setToken(res.token);
      await loadSession();
    },
    [loadSession],
  );

  const logout = useCallback(async () => {
    try {
      await api('POST', '/auth/logout');
    } catch {
      /* ignore */
    }
    setToken(null);
    setUser(null);
    setMe(null);
  }, []);

  const refresh = useCallback(async () => {
    await loadSession();
  }, [loadSession]);

  const setLanguage = useCallback(async (lang: 'en' | 'bn') => {
    await api('PATCH', '/me/preferences', { language: lang });
    await loadSession();
  }, [loadSession]);

  const value = useMemo<SessionState>(
    () => ({ ready, bootError, mode, bootMs, user, me, meta, login, loginDemo, logout, refresh, setLanguage }),
    [ready, bootError, mode, bootMs, user, me, meta, login, loginDemo, logout, refresh, setLanguage],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}

export function useTokenExists() {
  return Boolean(getToken());
}
