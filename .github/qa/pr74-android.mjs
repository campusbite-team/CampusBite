import assert from 'node:assert/strict';
import { fork, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

const database = new URL(process.env.DATABASE_URL);
assert.equal(database.host, '127.0.0.1:17689');
assert.equal(database.pathname, '/campusbite_pr74_android');
const backend = resolve('backend');
const require = createRequire(join(backend, 'package.json'));
const { PrismaClient } = require('@prisma/client');
const { provision } = await import(pathToFileURL(join(backend, 'prisma/provision.mjs')));
const db = new PrismaClient();
const fixture = await mkdtemp(join(tmpdir(), 'campusbite-pr74-'));
const authFile = join(fixture, 'accounts.env');
const uiFile = join(fixture, 'android.json');
const origin = 'http://127.0.0.1:17684/api/v1';
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let nest;
let apiClosed;

async function api(path, method, body, expected, headers = {}) {
  const result = await fetch(origin + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(result.status, expected, `${method} ${path}`);
  return result.json();
}

try {
  assert.equal(await provision(db, authFile), 4);
  const config = parseEnv(await readFile(authFile, 'utf8'));
  nest = fork(join(backend, 'dist/main.js'), [], {
    cwd: backend,
    silent: true,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      API_HOST: '127.0.0.1',
      PORT: '17684',
      EXPO_PUSH_ENABLED: 'false',
      TRUST_PROXY: '',
      JWT_ACCESS_SECRET: config.JWT_ACCESS_SECRET,
      JWT_REFRESH_SECRET: config.JWT_REFRESH_SECRET,
    },
  });
  nest.stdout.resume();
  nest.stderr.pipe(process.stderr);
  apiClosed = once(nest, 'close');
  await Promise.race([
    once(nest, 'message', { signal: AbortSignal.timeout(45000) }),
    apiClosed.then(() => { throw new Error('Test API did not start'); }),
  ]);

  async function signIn(role) {
    const login = await api('/auth/login', 'POST', {
      email: `${role}1@example.invalid`,
      password: config[`${role.toUpperCase()}1_PASSWORD`],
    }, 200);
    return { Authorization: `Bearer ${login.accessToken}` };
  }

  const student = await signIn('student');
  const checkout = {
    restaurantId: id(1),
    pickupPointId: id(2),
    items: [{ dishId: id(3), quantity: 2 }],
    paymentMethod: 'QR',
  };
  const quote = await api('/orders/preview', 'POST', checkout, 200, student);
  const order = await api('/orders', 'POST', { ...checkout, expectedTotal: quote.total }, 201, {
    ...student, 'Idempotency-Key': randomUUID(),
  });
  await writeFile(uiFile, JSON.stringify({
    order,
    student: config.STUDENT1_PASSWORD,
    shop: config.SHOP1_PASSWORD,
  }), { mode: 0o600 });
  const ui = spawn('python3', ['-u', '.github/qa/pr74-android.py', uiFile], { stdio: 'inherit' });
  assert.equal((await once(ui, 'close'))[0], 0, 'Android 13 QR acceptance');
  const final = await api(`/orders/${order.id}`, 'GET', undefined, 200, student);
  assert.equal(final.paymentStatus, 'PAID');
  assert.equal(final.paymentRejectionReason, undefined);
  assert.equal(final.status, 'PREPARING');
  console.log('PASS PostgreSQL: payment confirmed by the shop and order fulfillment state preserved.');
} finally {
  if (nest) { nest.kill(); await apiClosed; }
  await db.$disconnect();
  await rm(fixture, { recursive: true, force: true });
}
