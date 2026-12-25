import assert from 'node:assert/strict';
import { execFile, fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import suite from './api.smoke.js';
import {
  checkAuth,
  checkLogs,
  checkProxyLimit,
  prepareAccounts,
  checkShopRegistration,
} from './auth.integration.mjs';
import { checkOrders } from './orders.integration.mjs';
import { checkCheckout, verifyCheckoutRestart } from './checkout.integration.mjs';
import {
  checkTransitionDocs,
  checkTransitions,
  verifyTransitionsRestart,
} from './transitions.integration.mjs';
import { checkNotifications } from './notifications.integration.mjs';
import { checkPaymentDocs, checkPayments, verifyPaymentsRestart } from './payment.integration.mjs';
import { checkRestaurantSearch } from './search.integration.mjs';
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

// Each API process gets its own proxy configuration. Never inherit the host's proxy.
let trustProxy = '0';
let tokens;
let checkout;
let transitions;
let payments;
async function api(fn) {
  const revision = 'a'.repeat(40);
  const child = fork('dist/main.js', [], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      EXPO_PUSH_ENABLED: 'false',
      PORT: '0',
      API_HOST: '127.0.0.1',
      TRUST_PROXY: trustProxy,
      APP_REVISION: revision,
    },
    silent: true,
  });
  // Check both streams without exposing credentials in CI on failure.
  let logs = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8').on('data', (chunk) => (logs += chunk));
  }
  const closed = once(child, 'close');
  const exit = once(child, 'exit');
  try {
    const [{ url }] = await Promise.race([
      once(child, 'message', { signal: AbortSignal.timeout(20000) }),
      exit.then(() => {
        throw new Error('API exited before startup');
      }),
    ]);
    // The proxy-only run must not repeat checkout replay on an already accepted order.
    if (fn === checkProxyLimit) return await checkProxyLimit(url + '/api/v1');
    const swagger = await (await fetch(url + '/docs-json')).json();
    const health = await fetch(url + '/api/v1/health');
    assert.equal(health.status, 200);
    assert.deepEqual(
      await health.json(),
      contract.paths['/health'].get.responses['200'].content['application/json'].examples.ready
        .value,
    );
    assert.equal(health.headers.get('x-campusbite-commit'), revision);
    assert.equal(health.headers.get('cache-control'), 'no-store');
    const probe = swagger.paths['/api/v1/health'].get;
    assert.equal(probe.operationId, 'health');
    assert.ok(!probe.security?.length && probe.responses['503']);
    console.log('PASS public health, PostgreSQL readiness and commit header');
    checkTransitionDocs(swagger, contract);
    checkPaymentDocs(swagger, contract);
    for (const path of ['/orders', '/orders/preview']) {
      const operation = swagger.paths['/api/v1' + path].post;
      for (const status of Object.keys(contract.paths[path].post.responses))
        assert.ok(operation.responses[status], path + ' ' + status);
      const keys = operation.parameters.filter(
        (p) => p.in === 'header' && p.name.toLowerCase() === 'idempotency-key',
      );
      assert.equal(keys.length, path === '/orders' ? 1 : 0);
      if (keys.length) {
        assert.equal(keys[0].required, true);
        assert.equal(keys[0].schema.format, 'uuid');
      }
    }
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
      Register: 'Register',
      Credentials: 'Credentials',
      Refresh: 'Refresh',
      Session: 'Session',
      User: 'User',
      Order: 'Order',
      Payment: 'Payment',
      Restaurant: 'Restaurant',
      Dish: 'Dish',
      PurchasedLine: 'PurchasedLine',
      Event: 'Event',
      Contact: 'Contact',
      Pickup: 'Pickup',
      PreviewInput: 'PreviewInput',
      Quote: 'Quote',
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
      tokens = await checkAuth(url + '/api/v1', db, swagger);
      const response = await fetch(url + '/api/v1/orders/' + example.id, {
        headers: { Authorization: 'Bearer ' + tokens.student },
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
      console.log('PASS Swagger checkout headers, fields for 16 schemas and QR_PREPARING example');
      checkout = await checkCheckout(url + '/api/v1', tokens, db, contract);
      transitions = await checkTransitions(url + '/api/v1', tokens, db, contract);
      payments = await checkPayments(url + '/api/v1', tokens, db);
    } else {
      await verifyCheckoutRestart(url + '/api/v1', tokens, db, checkout);
      await verifyTransitionsRestart(url + '/api/v1', tokens, transitions);
      await verifyPaymentsRestart(url + '/api/v1', tokens, db, payments);
    }
    return await fn(url + '/api/v1', tokens);
  } finally {
    child.kill();
    await closed;
    checkLogs(logs);
  }
}

// Two orders must never share a code, and a collision must not lose or duplicate the order (#72).
async function checkCodeCollision(store, input, studentId, taken) {
  assert.match(taken, /^CB[2-9A-HJKMNP-TV-Z]{6}$/);
  const { nextCode } = store;
  const before = await db.order.count();
  const key = crypto.randomUUID();
  let calls = 0;
  store.nextCode = () => (++calls < 3 ? taken : nextCode());
  const order = await store.createOrder(input, studentId, key);
  assert.equal(calls, 3);
  assert.notEqual(order.code, taken);
  assert.equal((await store.createOrder(input, studentId, key)).id, order.id);
  assert.equal(await db.order.count(), before + 1);

  store.nextCode = () => taken;
  await assert.rejects(store.createOrder(input, studentId, crypto.randomUUID()), { code: 'P2002' });
  assert.equal(await db.order.count(), before + 1);
  store.nextCode = nextCode;
  await store.transitionOrder(order.id, { status: 'CANCELLED' }, { studentId });
  console.log('PASS order code collision: retried with a new code, one order, bounded attempts');
}

// Databases seeded before #77 get the new pictures; pictures chosen by the shop stay.
async function checkSeedPictures() {
  const dishes = { bunBo: '00000000-0000-4000-8000-000000000004' };
  dishes.comTam = '00000000-0000-4000-8000-000000000013';
  const original = await db.dish.findMany({ orderBy: { id: 'asc' } });
  await db.dish.update({
    where: { id: dishes.bunBo },
    data: { imageUrl: 'https://placehold.co/600x400?text=CampusBite', description: '' },
  });
  const own = { imageUrl: 'https://example.invalid/own.jpg', description: 'Món nhà làm' };
  await db.dish.update({ where: { id: dishes.comTam }, data: own });
  await run(process.execPath, ['prisma/seed.mjs']);
  const byId = (id) => db.dish.findUniqueOrThrow({ where: { id } });
  assert.deepEqual(
    await byId(dishes.bunBo),
    original.find((dish) => dish.id === dishes.bunBo),
  );
  const kept = await byId(dishes.comTam);
  assert.deepEqual({ imageUrl: kept.imageUrl, description: kept.description }, own);
  const { imageUrl, description } = original.find((dish) => dish.id === dishes.comTam);
  await db.dish.update({ where: { id: dishes.comTam }, data: { imageUrl, description } });
  console.log('PASS seed replaces placeholder pictures only');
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
  const order = await store.createOrder(input, secondId, crypto.randomUUID());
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
  await checkCodeCollision(store, input, secondId, order.code);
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
  await checkSeedPictures();
  await prepareAccounts(db);
  await checkRestaurantSearch(db);
  await checkNotifications(db);
  const state = await api(suite.smoke);
  trustProxy = '127.0.0.1/32';
  await api(async (base, access) => {
    await suite.verifyRestart(base, access, state);
    await checkShopRegistration(base, db, access.student);
    await checkOrders(db, base, access);
    const { stdout } = await run(
      process.execPath,
      [fileURLToPath(import.meta.resolve('tsx/cli')), '../mobile/test/tracking.integration.ts'],
      {
        env: {
          ...process.env,
          ORDER_TEST_URL: base,
          ORDER_TEST_TOKEN: access.student,
          ORDER_TEST_SHOP_TOKEN: access.owner,
        },
      },
    );
    console.log(stdout.trim());
    await checkProxyLimit(base);
  });
  trustProxy = '1';
  await api(checkProxyLimit);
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
