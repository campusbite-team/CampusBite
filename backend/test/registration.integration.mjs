import assert from 'node:assert/strict';
import { execFile, fork } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { checkShopRegistration } from './auth.integration.mjs';

const url = new URL(process.env.DATABASE_URL);
assert.ok(
  ['localhost', '127.0.0.1'].includes(url.hostname) &&
    /^\/[a-zA-Z0-9_]+_test$/.test(url.pathname) &&
    !url.search,
  'Use a local *_test database without query parameters',
);
const schema = 'registration_' + randomUUID().replaceAll('-', '');
url.searchParams.set('schema', schema);
process.env.DATABASE_URL = url.href;
const run = promisify(execFile);
const db = new PrismaClient();
let child;
let closed;

try {
  await run(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
  await run(process.execPath, ['prisma/seed.mjs']);
  child = fork('dist/main.js', [], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      APP_REVISION: 'a'.repeat(40),
      API_HOST: '127.0.0.1',
      PORT: '0',
      TRUST_PROXY: '0',
      EXPO_PUSH_ENABLED: 'false',
      JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),
      JWT_REFRESH_SECRET: randomBytes(32).toString('hex'),
    },
    silent: true,
  });
  closed = once(child, 'close');
  const [{ url: apiUrl }] = await Promise.race([
    once(child, 'message', { signal: AbortSignal.timeout(15000) }),
    once(child, 'exit').then(() => {
      throw new Error('Registration API exited before startup');
    }),
  ]);
  const base = apiUrl + '/api/v1';
  const password = randomBytes(20).toString('hex');
  const credentials = { email: 'registration-buyer@example.invalid', password };
  const registered = await fetch(base + '/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...credentials, name: 'Sinh viên thử', phone: '0123456789' }),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(registered.status, 201);
  const student = await registered.json();
  assert.equal(student.role, 'STUDENT');
  assert.ok(!('shopId' in student));
  const login = await fetch(base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
    signal: AbortSignal.timeout(10000),
  });
  assert.equal(login.status, 200);
  const session = await login.json();
  assert.deepEqual(session.user, student);
  console.log('PASS student signup and login remain available without shop information');
  await checkShopRegistration(base, db, session.accessToken);
} finally {
  try {
    if (child) {
      child.kill();
      await closed;
    }
  } finally {
    try {
      await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
    } finally {
      await db.$disconnect();
    }
  }
}
