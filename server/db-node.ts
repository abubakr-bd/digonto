import { DatabaseSync } from 'node:sqlite';
import type { SqlDriver } from '../shared/db';
import { normalizeParams } from '../shared/db';

export function makeNodeDriver(file: string): SqlDriver {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  let depth = 0;

  return {
    all<T = any>(sql: string, params?: any[]): T[] {
      const stmt = db.prepare(sql);
      return stmt.all(...normalizeParams(params)) as T[];
    },
    get<T = any>(sql: string, params?: any[]): T | undefined {
      const stmt = db.prepare(sql);
      return stmt.get(...normalizeParams(params)) as T | undefined;
    },
    run(sql: string, params?: any[]) {
      const stmt = db.prepare(sql);
      const res = stmt.run(...normalizeParams(params));
      return { changes: Number(res.changes ?? 0) };
    },
    exec(sql: string) {
      db.exec(sql);
    },
    transaction<T>(fn: () => T): T {
      if (depth > 0) return fn();
      depth += 1;
      db.exec('BEGIN');
      try {
        const out = fn();
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        depth -= 1;
      }
    },
  };
}
