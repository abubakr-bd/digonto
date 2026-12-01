/**
 * Runtime-agnostic SQL driver contract.
 * The same domain/API code runs on:
 *  - Node (`node:sqlite`) via server/db-node.ts  — authoritative server runtime
 *  - Browser (sql.js WASM) via web/sqljs.ts       — public demo runtime (synthetic data only)
 */
export type Row = Record<string, any>;

export interface SqlDriver {
  all<T = Row>(sql: string, params?: any[]): T[];
  get<T = Row>(sql: string, params?: any[]): T | undefined;
  run(sql: string, params?: any[]): { changes: number };
  exec(sql: string): void;
  transaction<T>(fn: () => T): T;
}

export function normalizeParams(params?: any[]): any[] {
  if (!params) return [];
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

/** Simple deterministic id generator — no external dependency, stable across runtimes. */
let counter = 0;
export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 0xffff;
  const t = Date.now().toString(36);
  const r = Math.random().toString(36).slice(2, 8);
  const c = counter.toString(36).padStart(3, '0');
  return `${prefix}_${t}${c}${r}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

export function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
