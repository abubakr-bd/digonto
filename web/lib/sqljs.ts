import initSqlJs, { type Database, type SqlValue } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type { SqlDriver } from '../../shared/db';
import { normalizeParams } from '../../shared/db';

const DB_NAME = 'digonto-demo';
const STORE = 'sqlite';
const KEY = 'db';

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadSnapshot(): Promise<Uint8Array | null> {
  try {
    const idb = await openIdb();
    return await new Promise((resolve) => {
      const tx = idb.transaction(STORE, 'readonly');
      const get = tx.objectStore(STORE).get(KEY);
      get.onsuccess = () => resolve(get.result ? new Uint8Array(get.result as ArrayBuffer) : null);
      get.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function saveSnapshot(bytes: Uint8Array): Promise<void> {
  try {
    const idb = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(bytes.buffer, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* persistence is best-effort in the public demo */
  }
}

export interface BrowserDb {
  driver: SqlDriver;
  persist: () => Promise<void>;
  reset: () => Promise<void>;
}

/**
 * sql.js (SQLite compiled to WebAssembly) driver for the public demo runtime.
 * The same schema, queries and API handlers run here as on the Node server.
 */
export async function createBrowserDb(): Promise<BrowserDb> {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl });
  const snapshot = await loadSnapshot();
  const db: Database = snapshot ? new SQL.Database(snapshot) : new SQL.Database();
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const persist = async () => {
    if (!dirty) return;
    dirty = false;
    await saveSnapshot(db.export());
  };

  const schedule = () => {
    dirty = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void persist();
    }, 500);
  };

  const driver: SqlDriver = {
    all<T = any>(sql: string, params?: any[]): T[] {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(normalizeParams(params) as SqlValue[]);
        const out: T[] = [];
        while (stmt.step()) out.push(stmt.getAsObject() as T);
        return out;
      } finally {
        stmt.free();
      }
    },
    get<T = any>(sql: string, params?: any[]): T | undefined {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(normalizeParams(params) as SqlValue[]);
        if (stmt.step()) return stmt.getAsObject() as T;
        return undefined;
      } finally {
        stmt.free();
      }
    },
    run(sql: string, params?: any[]) {
      db.run(sql, normalizeParams(params) as SqlValue[]);
      schedule();
      return { changes: db.getRowsModified() };
    },
    exec(sql: string) {
      db.exec(sql);
      schedule();
    },
    transaction<T>(fn: () => T): T {
      db.run('BEGIN');
      try {
        const out = fn();
        db.run('COMMIT');
        schedule();
        return out;
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    },
  };

  return {
    driver,
    persist,
    reset: async () => {
      db.run('PRAGMA writable_schema = 1;');
      const tables = driver.all<{ name: string }>(`SELECT name FROM sqlite_master WHERE type='table'`);
      for (const t of tables) {
        if (t.name.startsWith('sqlite_')) continue;
        try {
          db.run(`DROP TABLE IF EXISTS "${t.name}"`);
        } catch {
          /* ignore virtual table ordering issues */
        }
      }
      db.run('PRAGMA writable_schema = 0;');
      dirty = true;
      await persist();
      window.location.reload();
    },
  };
}
