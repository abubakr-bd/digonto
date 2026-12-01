import schemaSql from '../../shared/schema.sql?raw';
import { createApi, type ApiResponse } from '../../shared/api';
import { createBrowserCrypto } from '../../shared/crypto';
import { createBrowserDb, type BrowserDb } from './sqljs';

export type RuntimeMode = 'server' | 'local';

export interface Runtime {
  mode: RuntimeMode;
  call: <T = any>(method: string, path: string, body?: any, query?: Record<string, string>) => Promise<T>;
  persist: () => Promise<void>;
  reset: () => Promise<void>;
  bootMs: number;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const TOKEN_KEY = 'digonto.token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

let runtimePromise: Promise<Runtime> | null = null;

export function getRuntime(): Promise<Runtime> {
  if (!runtimePromise) runtimePromise = boot();
  return runtimePromise;
}

async function probeServer(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch('/api/health', { signal: controller.signal, headers: { accept: 'application/json' } });
    clearTimeout(timer);
    if (!res.ok) return false;
    const body = await res.json();
    return Boolean(body?.ok);
  } catch {
    return false;
  }
}

async function boot(): Promise<Runtime> {
  const started = performance.now();

  if (await probeServer()) {
    const call = async <T,>(method: string, path: string, body?: any, query?: Record<string, string>): Promise<T> => {
      const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query).toString()}` : '';
      const token = getToken();
      const res = await fetch(`/api${path}${qs}`, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: 'same-origin',
      });
      const text = await res.text();
      const json = text ? safeParse(text) : {};
      if (!res.ok) {
        throw new ApiClientError(res.status, json?.error ?? 'ERROR', json?.message ?? 'Request failed.');
      }
      return json as T;
    };
    return { mode: 'server', call, persist: async () => {}, reset: async () => {}, bootMs: performance.now() - started };
  }

  // ---- Local (public demo) runtime: same API layer, SQLite compiled to WASM ----
  const db: BrowserDb = await createBrowserDb();
  const api = createApi(db.driver, createBrowserCrypto(), {
    schemaSql: schemaSql as unknown as string,
    demoMode: true,
    runtime: 'browser',
  });

  const call = async <T,>(method: string, path: string, body?: any, query?: Record<string, string>): Promise<T> => {
    // Yield to the event loop so the UI can paint loading states.
    await new Promise((r) => setTimeout(r, 0));
    const res: ApiResponse = api.handle({
      method,
      path,
      body,
      query: query ?? {},
      token: getToken(),
      ip: 'demo',
      userAgent: navigator.userAgent,
    });
    if (res.status >= 400) {
      throw new ApiClientError(res.status, res.body?.error ?? 'ERROR', res.body?.message ?? 'Request failed.');
    }
    return res.body as T;
  };

  return {
    mode: 'local',
    call,
    persist: db.persist,
    reset: db.reset,
    bootMs: performance.now() - started,
  };
}

function safeParse(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return { error: 'NON_JSON', message: text.slice(0, 200) };
  }
}
