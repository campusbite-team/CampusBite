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
import { Store } from '../dist/store.js';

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
for (const key of ['DEMO_STUDENT_TOKEN', 'DEMO_SHOP_1_TOKEN', 'DEMO_SHOP_2_TOKEN'])
  process.env[key] = crypto.randomUUID();

const token = session(seededId(20)).accessToken;
async function api(fn) {
  const child = fork('dist/main.js', [], {
    env: { ...process.env, NODE_ENV: 'test', PORT: '0', API_HOST: '127.0.0.1' },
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
    for (const path of [
      '/orders/{orderId}/payment/report',
      '/shops/me/orders/{orderId}/payment/confirm',
    ]) {
      const operation = swagger.paths['/api/v1' + path].post;
      // Swagger UI sends every declared header. HTTP field names are case insensitive.
      const headers = operation.parameters.filter((p) => p.in === 'header');
      const versions = headers.filter((p) => p.name.toLowerCase() === 'if-match');
      assert.equal(versions.length, 1, path);
      assert.equal(versions[0].required, true);
      assert.ok(!headers.some((p) => p.name.toLowerCase() === 'authorization'));
      assert.ok(operation.security.some((s) => 'bearer' in s));
      for (const status of Object.keys(contract.paths[path].post.responses))
        assert.ok(operation.responses[status], status);
    }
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

// Exercise the same Store interface as #39 without adding a second login mechanism.
async function checkStudentOwnership() {
  const store = new Store(db);
  const demoId = '00000000-0000-4000-8000-000000000020';
  const secondId = '00000000-0000-4000-8000-000000000022';
  const { restaurantId, pickupPoint, items, total } =
    contract.components.examples.QR_PREPARING.value;
  const input = {
    restaurantId,
    pickupPointId: pickupPoint.id,
    paymentMethod: 'QR',
    expectedTotal: total,
    items: items.map(({ dishId, quantity }) => ({ dishId, quantity })),
  };
  const order = await store.createOrder(input, secondId);
  assert.deepEqual(await store.findOrder(order.id, secondId), order);
  assert.equal(order.pickupPoint.name, pickupPoint.name);
  await assert.rejects(store.findOrder(order.id, demoId), { status: 404 });
  const cancel = { status: 'CANCELLED' };
  await assert.rejects(store.transitionOrder(order.id, cancel, { studentId: demoId }), {
    status: 404,
  });
  await assert.rejects(store.changePayment(order.id, 'report', demoId, order.version), {
    status: 403,
  });
  const cancelled = await store.transitionOrder(order.id, cancel, { studentId: secondId });
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(cancelled.version, order.version + 1);
  console.log('PASS Store: second student owns receipt and cancellation, other student denied');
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
  const first = await db.payment.findUniqueOrThrow({ where: { orderId: state.qrCompleted.id } });
  const second = await db.payment.findUniqueOrThrow({ where: { orderId: state.secondId } });
  assert.equal(first.confirmedById, '00000000-0000-4000-8000-000000000021');
  assert.equal(second.confirmedById, '00000000-0000-4000-8000-000000000023');
  assert.ok(first.confirmedAt && second.confirmedAt);
  assert.equal(second.amount, 35000);
  console.log('PASS persisted confirmation time and shop account after restart');
  await checkStudentOwnership();
} finally {
  try {
    await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  } finally {
    await db.$disconnect();
  }
}
