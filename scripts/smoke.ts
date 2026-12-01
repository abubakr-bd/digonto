import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeNodeDriver } from '../server/db-node';
import { createNodeCrypto } from '../server/crypto-node';
import { createApi } from '../shared/api';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const schema = readFileSync(join(ROOT, 'shared', 'schema.sql'), 'utf8');

const driver = makeNodeDriver(':memory:');
const api = createApi(driver, createNodeCrypto(), { schemaSql: schema, demoMode: true, runtime: 'node' });

const r = api.handle({ method: 'POST', path: '/auth/demo', body: { persona: 'immigrant' }, ip: '127.0.0.1' });
console.log('demo login', r.status, r.body.user?.fullName ?? r.body);
const token = r.body.token;

for (const path of ['/overview', '/journey', '/cases', '/documents', '/career', '/credentials', '/language', '/housing', '/benefits', '/community', '/ai/agents', '/ai/conversations', '/memory', '/workflows', '/approvals', '/notifications', '/analytics']) {
  const res = api.handle({ method: 'GET', path, token });
  const size = JSON.stringify(res.body).length;
  console.log(res.status, path, size, res.status >= 400 ? JSON.stringify(res.body).slice(0, 300) : '');
}

const chat = api.handle({ method: 'POST', path: '/ai/chat', token, body: { message: 'What should I do next?' } });
console.log('chat', chat.status, chat.body.result?.intent, (chat.body.result?.content ?? '').slice(0, 120));
if (chat.status !== 200) console.log(JSON.stringify(chat.body).slice(0, 800));

const chat2 = api.handle({ method: 'POST', path: '/ai/chat', token, body: { message: 'Improve my CV' } });
console.log('chat2', chat2.status, chat2.body.result?.intent, chat2.body.result?.status);
if (chat2.status !== 200) console.log(JSON.stringify(chat2.body).slice(0, 800));
