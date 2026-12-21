import assert from 'node:assert/strict';
import { execFile, fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import suite from './api.smoke.js';
import { checkOrders } from './orders.integration.mjs';
import { seededId, session } from './order-fixtures.mjs';

const contract = parse(readFileSync('../docs/api/openapi.yaml', 'utf8'));
const url = new URL(process.env.DATABASE_URL);
assert.ok(
  ['localhost', '127.0.0.1'].includes(url.hostname) &&
    /^\/[a-zA-Z0-9_]+_test$/.test(url.pathname) &&
    !url.search,
  'Use local *_test database without query parameters',
);
const run = promisify(execFile);
// Use a private schema so a repeated run never modifies existing test data.
const schema = 'run_' + crypto.randomUUID().replaceAll('-', '');
url.searchParams.set('schema', schema);
process.env.DATABASE_URL = url.href;
const db = new PrismaClient();
const token = session(seededId(20)).accessToken;
async function api(fn) {
  const child = fork('dist/main.js', [], {
    env: { ...process.env, PORT: '0', API_HOST: '127.0.0.1' },
    silent: true,
  });
  child.stderr.pipe(process.stderr);
  child.stdout.resume();
  const exit = once(child, 'exit');
  try {
    const [{ url }] = await Promise.race([
      once(child, 'message', { signal: AbortSignal.timeout(20000) }),
      exit.then(() => {
        throw new Error('API exited before startup');
      }),
    ]);
    const swagger = await (await fetch(url + '/docs-json')).json();
    assert.ok(swagger.paths['/api/v1/orders']);
    for (const [actual, expected] of Object.entries({
      Order: 'Order',
      Restaurant: 'Restaurant',
      Dish: 'Dish',
      PurchasedLine: 'PurchasedLine',
      Event: 'Event',
      Contact: 'Contact',
      Pickup: 'Pickup',
      CreateOrderDto: 'Checkout',
      CreateOrderItemDto: 'Line',
    })) {
      const model = swagger.components.schemas[actual];
      const spec = contract.components.schemas[expected];
      assert.deepEqual(
        Object.keys(model.properties).sort(),
        Object.keys(spec.properties).sort(),
        actual,
      );
      assert.deepEqual([...model.required].sort(), [...spec.required].sort(), actual);
    }
    const example = contract.components.examples.QR_PREPARING.value;
    if (fn === suite.smoke) {
      const response = await fetch(url + '/api/v1/orders/' + example.id, {
        headers: { Authorization: 'Bearer ' + token },
      });
      const normalize = (o) =>
        JSON.parse(
          JSON.stringify(o, (key, value) =>
            ['at', 'etaAt', 'createdAt', 'updatedAt'].includes(key)
              ? new Date(value).toISOString()
              : value,
          ),
        );
      assert.deepEqual(normalize(await response.json()), normalize(example));
      console.log(
        'PASS Swagger required fields and properties for 9 schemas, QR_PREPARING example',
      );
    }
    return await fn(url + '/api/v1', token);
  } finally {
    child.kill();
    await exit;
  }
}
try {
  await run(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy']);
  for (let i = 0; i < 2; i++) await run(process.execPath, ['prisma/seed.mjs']);
  const counts = await Promise.all(
    [
      db.user,
      db.restaurant,
      db.dish,
      db.pickupPoint,
      db.order,
      db.orderEvent,
      db.orderLine,
      db.payment,
    ].map((t) => t.count()),
  );
  assert.deepEqual(counts, [4, 2, 5, 2, 1, 2, 2, 1]);
  assert.equal(await db.user.count({ where: { role: 'STUDENT' } }), 2);
  const payment = await db.payment.findFirstOrThrow();
  assert.ok(payment.testOnly && payment.qrPayload.startsWith('CAMPUSBITE-TEST:'));
  console.log(
    'PASS empty schema migration and seed x2: 4 users, 2 shops, 5 dishes, 2 pickup points, 1 QR order',
  );
  const state = await api(suite.smoke);
  await api((base) => suite.verifyRestart(base, state, token));
  await api(async (base) => {
    await checkOrders(db, base);
    const { stdout } = await run(
      process.execPath,
      [fileURLToPath(import.meta.resolve('tsx/cli')), '../mobile/test/tracking.integration.ts'],
      {
        env: { ...process.env, ORDER_TEST_URL: base, ORDER_TEST_TOKEN: token },
      },
    );
    console.log(stdout.trim());
  });
} finally {
  try {
    await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  } finally {
    await db.$disconnect();
  }
}
