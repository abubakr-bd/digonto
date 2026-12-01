import express from 'express';
import cookieParser from 'cookie-parser';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeNodeDriver } from './db-node';
import { createNodeCrypto } from './crypto-node';
import { createApi } from '../shared/api';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DATA_DIR = join(ROOT, 'data');
if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });

const PORT = Number(process.env.PORT ?? 4173);
const DB_FILE = process.env.DIGONTO_DB ?? join(DATA_DIR, 'digonto.db');
const DEMO_MODE = process.env.DIGONTO_DEMO !== 'false';
const SCHEMA = readFileSync(join(ROOT, 'shared', 'schema.sql'), 'utf8');

const driver = makeNodeDriver(DB_FILE);
const crypto = createNodeCrypto();
const api = createApi(driver, crypto, { schemaSql: SCHEMA, demoMode: DEMO_MODE, runtime: 'node' });

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
  next();
});

function tokenFrom(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) return auth.slice(7);
  const cookie = (req as any).cookies?.dg_session;
  return typeof cookie === 'string' ? cookie : null;
}

app.all('/api/*', (req, res) => {
  const path = req.path.replace(/^\/api/, '') || '/';
  const query: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.query)) if (typeof v === 'string') query[k] = v;

  const result = api.handle({
    method: req.method,
    path,
    query,
    body: req.body,
    token: tokenFrom(req),
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });

  if (result.body && typeof result.body === 'object' && typeof result.body.token === 'string') {
    res.cookie('dg_session', result.body.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' && process.env.DIGONTO_INSECURE_COOKIES !== 'true',
      maxAge: 12 * 60 * 60 * 1000,
      path: '/',
    });
  }
  if (path === '/auth/logout') {
    res.clearCookie('dg_session', { path: '/' });
  }
  res.status(result.status).json(result.body);
});

const DIST = join(ROOT, 'dist');
if (existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'NOT_FOUND' });
    res.sendFile(join(DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) =>
    res
      .status(200)
      .type('text/plain')
      .send('Digonto API is running. Build the web app with `npm run build`, or run `npm run dev` for the Vite dev server.'),
  );
}

app.listen(PORT, () => {
  console.log(`\n  DIGONTO — Beyond Browsing. Beyond Boundaries.`);
  console.log(`  Runtime: node:sqlite  ·  DB: ${DB_FILE}`);
  console.log(`  API + app: http://localhost:${PORT}`);
  console.log(`  Demo mode: ${DEMO_MODE ? 'enabled' : 'disabled'}\n`);
});

process.on('SIGINT', () => {
  console.log('\nShutting down.');
  process.exit(0);
});
