import assert from 'node:assert/strict';
import { fork, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, unlink, rmdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, '127.0.0.1');
assert.equal(database.port, '17689');
assert.equal(database.pathname, '/campusbite_pr61_android');
const origin = 'http://127.0.0.1:17684';
const backend = resolve('backend');
const require = createRequire(join(backend, 'package.json'));
const { PrismaClient } = require('@prisma/client');
const { provision } = await import(pathToFileURL(join(backend, 'prisma/provision.mjs')));
const db = new PrismaClient();
const fixture = await mkdtemp(join(tmpdir(), 'campusbite-pr61-'));
const authFile = join(fixture, 'accounts.env');
const uiFile = join(fixture, 'android.json');
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const state = { payments: [], studentDetail: {}, poll: 'idle' };
let qr;
let student;
let shop;
let nest;
let exit;
let target;

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function api(path, method, body, status, headers = {}) {
  const result = await fetch(`${target}/api/v1${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(result.status, status, `${method} ${path}`);
  return result.json();
}

const detail = () => `/orders/${qr.id}`;
const shopDetail = () => `/shops/me/orders/${qr.id}`;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  try {
    if (url.pathname === '/qa/state' && req.method === 'GET') return json(res, 200, state);
    if (url.pathname === '/qa/advance' && req.method === 'POST') {
      const order = await api(shopDetail(), 'PATCH', { status: 'DELIVERING' }, 200, shop);
      assert.equal(order.status, 'DELIVERING');
      return json(res, 200, { version: order.version });
    }
    if (url.pathname === '/qa/hold-shop-poll' && req.method === 'POST') {
      assert.equal(state.poll, 'idle');
      state.poll = 'armed';
      return json(res, 200, state);
    }
    if (url.pathname === '/qa/arrive-and-report' && req.method === 'POST') {
      const current = await api(shopDetail(), 'GET', undefined, 200, shop);
      assert.equal(current.paymentStatus, 'UNPAID');
      assert.equal(current.paymentRejectionReason, 'Chua thay giao dich');
      const arrived = await api(shopDetail(), 'PATCH', { status: 'ARRIVED' }, 200, shop);
      const reported = await api(`${detail()}/payment/report`, 'POST', undefined, 200, {
        ...student,
        'If-Match': `"${arrived.version}"`,
      });
      assert.equal(reported.paymentStatus, 'REPORTED');
      return json(res, 200, { version: reported.version });
    }
    if (!url.pathname.startsWith('/api/v1/')) return json(res, 404, {});

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const headers = Object.fromEntries(
      ['authorization', 'content-type', 'if-match', 'idempotency-key'].flatMap((key) =>
        req.headers[key] ? [[key, req.headers[key]]] : [],
      ),
    );
    const held =
      state.poll === 'armed' && req.method === 'GET' && url.pathname === `/api/v1${shopDetail()}`;
    if (held) {
      state.poll = 'fetching';
      await delay(8000);
    }
    const upstream = await fetch(target + url.pathname + url.search, {
      method: req.method,
      headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    const content = await upstream.text();
    if (req.method === 'GET' && url.pathname === `/api/v1${detail()}` && upstream.ok) {
      const { status, version, paymentStatus } = JSON.parse(content);
      state.studentDetail = { status, version, paymentStatus };
    }
    if (held) state.poll = 'finished';
    if (req.method === 'POST' && url.pathname.includes(`/${qr.id}/payment/`)) {
      state.payments.push({
        action: url.pathname.split('/').at(-1),
        version: headers['if-match'],
        status: upstream.status,
      });
    }
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(content);
  } catch (error) {
    console.error(error.message);
    if (!res.headersSent) json(res, 502, { error: 'QA fixture error' });
  }
});

try {
  assert.equal(await provision(db, authFile), 4);
  const config = parseEnv(await readFile(authFile, 'utf8'));
  nest = fork(join(backend, 'dist/main.js'), [], {
    cwd: backend,
    silent: true,
    env: {
      ...process.env,
      PORT: '0',
      API_HOST: '127.0.0.1',
      NODE_ENV: 'test',
      EXPO_PUSH_ENABLED: 'false',
      TRUST_PROXY: '',
      JWT_ACCESS_SECRET: config.JWT_ACCESS_SECRET,
      JWT_REFRESH_SECRET: config.JWT_REFRESH_SECRET,
    },
  });
  nest.stdout.resume();
  nest.stderr.pipe(process.stderr);
  exit = once(nest, 'close');
  target = (await Promise.race([
    once(nest, 'message', { signal: AbortSignal.timeout(45000) }),
    exit.then(() => { throw new Error('Test API failed to start'); }),
  ]))[0].url;

  async function signIn(email, password) {
    const { accessToken } = await api('/auth/login', 'POST', { email, password }, 200);
    return { Authorization: `Bearer ${accessToken}` };
  }
  student = await signIn('student1@example.invalid', config.STUDENT1_PASSWORD);
  shop = await signIn('shop1@example.invalid', config.SHOP1_PASSWORD);
  const checkout = {
    restaurantId: id(1),
    pickupPointId: id(2),
    items: [{ dishId: id(3), quantity: 2 }],
    paymentMethod: 'QR',
  };
  const quote = await api('/orders/preview', 'POST', checkout, 200, student);
  qr = await api('/orders', 'POST', { ...checkout, expectedTotal: quote.total }, 201, {
    ...student,
    'Idempotency-Key': randomUUID(),
  });
  await api(shopDetail(), 'PATCH', { status: 'PREPARING', etaMinutes: 20 }, 200, shop);
  await new Promise((listen, reject) => {
    server.once('error', reject);
    server.listen(17684, '127.0.0.1', listen);
  });

  await writeFile(uiFile, JSON.stringify({
    code: qr.code,
    student: config.STUDENT1_PASSWORD,
    shop: config.SHOP1_PASSWORD,
  }), { mode: 0o600 });
  const ui = spawn('python3', ['-u', '.github/qa/pr61-android.py', uiFile], { stdio: 'inherit' });
  const [uiResult] = await once(ui, 'close');
  if (uiResult !== 0) console.error('Observed API state:', JSON.stringify(state));
  assert.equal(uiResult, 0, 'Android QR acceptance');
  const final = await api(detail(), 'GET', undefined, 200, student);
  assert.equal(final.paymentStatus, 'PAID');
  assert.equal(final.status, 'COMPLETED');
  assert.deepEqual(final.history.map((event) => event.status), [
    'PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED',
  ]);
  assert.deepEqual(state.payments.map((entry) => [entry.action, entry.status]), [
    ['report', 200], ['reject', 200], ['confirm', 200],
  ]);
  console.log('PASS API and PostgreSQL: both roles used real accounts; QR paid and completed exactly once.');
} finally {
  if (server.listening) {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
  if (nest) {
    nest.kill();
    await exit;
  }
  await db.$disconnect();
  await unlink(uiFile).catch(() => undefined);
  await unlink(authFile).catch(() => undefined);
  await rmdir(fixture);
}
