import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { AppModule } from '../dist/app.module.js';
import { NotificationWorker } from '../dist/modules/notifications/notification.worker.js';
import {
  cleanOrders,
  createStudents,
  seededId,
  openSession,
  seedOrder,
  students,
} from './order-fixtures.mjs';

export async function checkNotifications(db) {
  assert.match(
    new URL(process.env.DATABASE_URL).searchParams.get('schema') ?? '',
    /^run_[a-f0-9]{32}$/,
  );
  const app = await NestFactory.create(AppModule, { logger: false });
  try {
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.listen(0, '127.0.0.1');
    await createStudents(db);
    await checkDelivery(app, db, (await app.getUrl()) + '/api/v1');
    await checkHistoricalNotifications(db, app.get(NotificationWorker));
  } finally {
    await app.close();
    await cleanOrders(db);
  }
}

async function checkHistoricalNotifications(db, worker) {
  const inbox = (orderId) =>
    db.notification.findMany({ where: { orderId }, orderBy: { version: 'asc' } });
  const demo = await inbox(seededId(6));
  assert.deepEqual(
    demo.map((n) => [n.type, n.recipient, n.isRead]),
    [
      ['NEW_ORDER', 'shop:' + seededId(1), true],
      ['PREPARING', 'student:' + seededId(20), true],
    ],
  );

  const [{ started_at: rollout }] = await db.$queryRaw`
    SELECT started_at FROM "_prisma_migrations"
    WHERE migration_name = '202612220002_notifications' AND finished_at IS NOT NULL
      AND rolled_back_at IS NULL`;
  const before = new Date(rollout.getTime() - 60000);
  const after = new Date(rollout.getTime() + 1000);
  const active = await seedOrder(db, students.A, 'COD_PENDING', {
    status: 'PREPARING',
    version: 2,
    history: {
      create: [
        { version: 1, status: 'PENDING', at: before },
        { version: 2, status: 'PREPARING', at: after },
      ],
    },
  });
  // The original worker already collected both events. Only the first one is historical.
  await worker.runOnce();
  const [old, recent] = await inbox(active.id);
  assert.equal(old.isRead, false);
  assert.equal(recent.isRead, false);

  // A second order has never been collected by the worker.
  const statuses = ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED'];
  const past = await seedOrder(db, students.B, 'COD_PENDING', {
    status: 'COMPLETED',
    version: statuses.length,
    history: {
      create: statuses.map((status, i) => ({ version: i + 1, status, at: before })),
    },
  });
  const migration = readFileSync(
    new URL(
      '../prisma/migrations/202612220003_historical_notifications/migration.sql',
      import.meta.url,
    ),
    'utf8',
  );
  await db.$executeRawUnsafe(migration);
  const backfilled = await inbox(past.id);
  assert.deepEqual(
    backfilled.map((n) => [n.type, n.recipient, n.createdAt, n.isRead]),
    [
      ['NEW_ORDER', 'shop:' + past.restaurantId, before, true],
      ['PREPARING', 'student:' + students.B, before, true],
      ['DELIVERING', 'student:' + students.B, before, true],
      ['ARRIVED', 'student:' + students.B, before, true],
    ],
  );
  await db.$executeRawUnsafe(migration);
  await worker.runOnce();
  assert.deepEqual(await inbox(active.id), [{ ...old, isRead: true }, recent]);
  assert.deepEqual(await inbox(past.id), backfilled);
  assert.deepEqual(await inbox(seededId(6)), demo);
  assert.equal(
    await db.pushDelivery.count({ where: { eventId: { in: backfilled.map((n) => n.id) } } }),
    0,
  );
  console.log('PASS notification rollout: demo, old events, preserved unread and repeat migration');
}

async function checkDelivery(app, db, base) {
  const worker = app.get(NotificationWorker);
  const tick = () => worker.runOnce();
  const shopA = seededId(1),
    shopB = seededId(11);
  const a = await openSession(db, students.A);
  const b = await openSession(db, students.B);
  const merchantA = await openSession(db, seededId(21), { shopId: shopA });
  const merchantB = await openSession(db, seededId(23), { shopId: shopB });
  const http = globalThis.fetch;
  const sent = [];
  let reply;
  const expired = { status: 'error', details: { error: 'DeviceNotRegistered' } };
  const devices = [a, b, merchantA, merchantB].map((auth) => ({
    auth,
    id: randomUUID(),
    token: 'ExpoPushToken[' + randomUUID() + ']',
  }));
  const [da, dbb, ma, mb] = devices;
  const ids = devices.map((d) => d.id);
  async function api(auth, path, method = 'GET', body, expected = 200) {
    const res = await http(base + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + auth,
        'Content-Type': 'application/json',
        ...(path === '/orders' ? { 'Idempotency-Key': randomUUID() } : {}),
      },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, expected, method + ' ' + path.split('?')[0]);
    if (expected !== 204) return res.json();
  }
  const put = ({ auth, id, token }) =>
    api(auth, '/devices/' + id, 'PUT', { expoPushToken: token }, 204);
  const list = (auth, query = '', status = 200) =>
    api(auth, '/notifications' + query, 'GET', undefined, status);
  const device = (id) => db.pushDevice.findUnique({ where: { deviceId: id } });
  const create = (auth, restaurantId, expected = 201, paymentMethod = 'COD') =>
    api(
      auth,
      '/orders',
      'POST',
      {
        restaurantId,
        pickupPointId: seededId(2),
        paymentMethod,
        note: 'PRIVATE',
        expectedTotal: expected === 409 ? 1 : restaurantId === shopA ? 60000 : 35000,
        items: [{ dishId: seededId(restaurantId === shopA ? 3 : 13), quantity: 1 }],
      },
      expected,
    );
  const transition = (order, status, extra = {}) =>
    api(
      order.restaurantId === shopA ? merchantA : merchantB,
      '/shops/me/orders/' + order.id,
      'PATCH',
      { status, ...extra },
    );
  const due = (where) => db.pushDelivery.updateMany({ where, data: { nextAttempt: new Date(0) } });
  const checkPush = async (user, order, type) => {
    const item = (await list(user.auth)).items.find(
      (n) => n.orderId === order.id && n.type === type,
    );
    assert.ok(item, type);
    assert.deepEqual(Object.keys(item).sort(), [
      'createdAt',
      'id',
      'isRead',
      'orderCode',
      'orderId',
      'type',
    ]);
    const push = sent.find((m) => m.data.eventId === item.id);
    assert.ok(push);
    assert.equal(push.to, user.token);
    assert.deepEqual(push.data, { eventId: item.id, orderId: order.id, type });
    assert.deepEqual(Object.keys(push).sort(), ['body', 'data', 'title', 'to']);
    for (const field of [
      'PRIVATE',
      order.customer.phone,
      order.pickupPoint.name,
      order.customer.name,
    ])
      assert.ok(!JSON.stringify(push).includes(field));
    return push;
  };

  // Exercise the real HTTP routes. Only the external Expo transport is intercepted.
  const enabled = process.env.EXPO_PUSH_ENABLED;
  process.env.EXPO_PUSH_ENABLED = 'true';
  globalThis.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    if (url === 'https://exp.host/--/api/v2/push/getReceipts') {
      const id = body.ids[0];
      return Response.json({
        data: { [id]: id === 'expired-ticket' ? expired : { status: 'ok' } },
      });
    }
    if (url !== 'https://exp.host/--/api/v2/push/send') throw Error('Unexpected provider');
    sent.push(body);
    return reply ? reply() : Response.json({ data: { status: 'ok', id: randomUUID() } });
  };
  try {
    await list('invalid', '', 401);
    await api(a, '/devices/bad', 'PUT', { expoPushToken: da.token }, 400);
    await api(a, '/devices/' + da.id, 'PUT', { expoPushToken: da.token, recipient: shopB }, 400);
    await api(a, '/devices/' + da.id, 'PUT', { expoPushToken: 'bad' }, 400);
    await tick();
    const baseline = await list(merchantA);
    for (const d of devices) await put(d);
    await create(a, shopA, 409);
    const original = await device(da.id);
    await Promise.all([put(da), put(da)]);
    assert.equal((await device(da.id)).id, original.id);
    await assert.rejects(
      db.$transaction(async (tx) => {
        await seedOrder(tx, students.A, 'COD_PENDING', {
          history: { create: { version: 1, status: 'PENDING' } },
        });
        await tick();
        throw Error('rollback');
      }),
      /rollback/,
    );
    await tick();
    assert.equal(sent.length, 0);
    assert.deepEqual(await list(merchantA), baseline);

    const first = await create(a, shopA);
    const second = await create(b, shopB);
    await Promise.all([tick(), tick()]);
    await tick();
    assert.equal(sent.length, 2);
    const shopPush = await checkPush(ma, first, 'NEW_ORDER');
    await checkPush(mb, second, 'NEW_ORDER');
    assert.equal((await list(a)).items.length, 0);
    const accepted = await transition(first, 'PREPARING', { etaMinutes: 20 });
    const eta = new Date(Date.parse(accepted.etaAt) + 7 * 3600000).toISOString().slice(11, 16);
    const conflict = await api(a, '/orders/' + first.id, 'PATCH', { status: 'CANCELLED' }, 409);
    assert.equal(conflict.code, 'INVALID_TRANSITION');
    assert.equal(conflict.currentStatus, 'PREPARING');
    await transition(second, 'REJECTED', { reason: 'PRIVATE' });
    await tick();
    const studentPush = await checkPush(da, first, 'PREPARING');
    assert.ok(studentPush.body.includes(eta));
    await checkPush(dbb, second, 'REJECTED');
    for (const [version, status] of [
      [3, 'DELIVERING'],
      [4, 'ARRIVED'],
    ]) {
      assert.equal((await transition(first, status)).version, version);
      await tick();
      await checkPush(da, first, status);
    }
    await transition(first, 'COMPLETED');
    await tick();
    assert.equal(sent.length, 6);
    assert.equal((await list(b)).items.length, 1);
    const page = await list(a, '?limit=1&unreadOnly=true');
    assert.ok(page.nextCursor);
    const readPath = '/notifications/' + page.items[0].id;
    await api(b, readPath, 'PATCH', { isRead: true }, 404);
    await api(a, readPath, 'PATCH', { isRead: false }, 400);
    for (let i = 0; i < 2; i++)
      assert.deepEqual(await api(a, readPath, 'PATCH', { isRead: true }), {
        ...page.items[0],
        isRead: true,
      });
    const next = '?unreadOnly=true&cursor=' + page.nextCursor;
    assert.equal((await list(a, next)).items.length, 2);
    await list(b, next, 400);
    await list(a, '?cursor=' + page.nextCursor, 400);
    for (const query of ['?limit=51', '?unreadOnly=1', '?cursor=invalid'])
      await list(a, query, 400);
    await api(a, '/shops/me/orders/' + first.id, 'GET', undefined, 403);
    await api('invalid', '/shops/me/orders/' + first.id, 'GET', undefined, 401);
    const actors = [a, b, merchantA, merchantB].map((accessToken, i) => ({
      accessToken,
      user: {
        role: i < 2 ? 'STUDENT' : 'SHOP',
        id: [students.A, students.B, seededId(21), seededId(23)][i],
      },
    }));
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        fileURLToPath(import.meta.resolve('tsx/cli')),
        '../mobile/test/notifications.integration.ts',
      ],
      {
        env: {
          ...process.env,
          NOTICE_TEST: JSON.stringify({
            base,
            actors,
            shopPush: shopPush.data,
            studentPush: studentPush.data,
          }),
        },
      },
    );
    console.log(stdout.trim());
    await due({ ticketId: { not: null } });
    await tick();
    assert.equal(await db.pushDelivery.count({ where: { outcome: 'PROVIDER_ACCEPTED' } }), 6);
    assert.equal(sent.length, 6);
    console.log(
      'PASS HTTP orders → OrderEvent → notifications: 2 shops, 2 students, 5 events, ETA, rollback, concurrent replay, privacy and inbox',
    );

    // QR payment results reach the student without touching the delivery history.
    const pay = async (order, action, version, status = 200, body) => {
      const path = (action === 'report' ? '' : '/shops/me') + '/orders/' + order.id;
      const res = await http(base + path + '/payment/' + action, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + (action === 'report' ? a : merchantA),
          'Content-Type': 'application/json',
          'If-Match': `"${version}"`,
        },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, status, action);
      return res.json();
    };
    const reason = { reason: 'PRIVATE' };
    const qr = await create(a, shopA, 201, 'QR');
    const cooking = await transition(qr, 'PREPARING', { etaMinutes: 20 });
    await tick();
    const paymentNotices = () =>
      db.notification.findMany({
        where: { orderId: qr.id, paymentVersion: { not: null } },
        orderBy: { paymentVersion: 'asc' },
        select: { type: true, recipient: true, version: true, paymentVersion: true },
      });
    const notice = (type, paymentVersion) => ({
      type,
      recipient: 'student:' + students.A,
      version: null,
      paymentVersion,
    });
    await pay(qr, 'report', 2);
    await pay(qr, 'reject', 2, 412, reason);
    await pay(qr, 'reject', 3, 400, { reason: ' ' });
    assert.deepEqual(await paymentNotices(), []);
    const rejected = await pay(qr, 'reject', 3, 200, reason);
    await pay(qr, 'reject', 3, 412, reason);
    await pay(qr, 'reject', 4, 409, reason);
    assert.deepEqual(await paymentNotices(), [notice('PAYMENT_REJECTED', 4)]);
    await Promise.all([tick(), tick()]);
    await tick();
    const rejectedPush = await checkPush(da, qr, 'PAYMENT_REJECTED');
    assert.ok(!JSON.stringify(rejectedPush).includes(String(qr.total)));
    assert.equal(sent.filter((m) => m.data.type === 'PAYMENT_REJECTED').length, 1);
    assert.deepEqual([rejected.status, rejected.history], [cooking.status, cooking.history]);

    // The student reported again before this push went out, so it is no longer true.
    await pay(qr, 'report', 4);
    await pay(qr, 'reject', 5, 200, reason);
    await pay(qr, 'report', 6);
    await tick();
    assert.equal(sent.filter((m) => m.data.type === 'PAYMENT_REJECTED').length, 1);

    const paid = await pay(qr, 'confirm', 7);
    assert.deepEqual(await pay(qr, 'confirm', 8), paid);
    await tick();
    await checkPush(da, qr, 'PAYMENT_CONFIRMED');
    assert.deepEqual(await paymentNotices(), [
      notice('PAYMENT_REJECTED', 4),
      notice('PAYMENT_REJECTED', 6),
      notice('PAYMENT_CONFIRMED', 8),
    ]);
    assert.deepEqual([paid.status, paid.history], [cooking.status, cooking.history]);
    // A failed transaction saves neither the payment nor its notification.
    const undone = await create(a, shopA, 201, 'QR');
    await transition(undone, 'PREPARING', { etaMinutes: 20 });
    await pay(undone, 'report', 2);
    await db.$executeRawUnsafe(
      'ALTER TABLE "notifications" ADD CONSTRAINT "test_block" CHECK (type <> \'PAYMENT_CONFIRMED\') NOT VALID',
    );
    try {
      await pay(undone, 'confirm', 3, 500);
    } finally {
      await db.$executeRawUnsafe('ALTER TABLE "notifications" DROP CONSTRAINT "test_block"');
    }
    const kept = await db.order.findUniqueOrThrow({ where: { id: undone.id } });
    assert.deepEqual([kept.paymentStatus, kept.version], ['REPORTED', 3]);
    await tick();
    await due({ ticketId: { not: null } });
    await tick();
    console.log(
      'PASS payment results: reject and confirm notify the student once, privacy, stale push, conflict and rollback',
    );

    reply = () => new Response(null, { status: 503 });
    const delayed = await create(a, shopA);
    await tick();
    assert.ok(await db.order.findUnique({ where: { id: delayed.id } }));
    const pending = await db.pushDelivery.findFirstOrThrow({
      where: { notification: { orderId: delayed.id } },
    });
    assert.equal(pending.attempts, 1);
    assert.ok(pending.nextAttempt);
    reply = undefined;
    await due({ id: pending.id });
    await tick();
    assert.equal(sent.at(-1).data.eventId, pending.eventId);
    assert.ok((await db.pushDelivery.findUnique({ where: { id: pending.id } })).ticketId);

    reply = () => new Response(null, { status: 429 });
    const limited = await create(b, shopB);
    const limitedJob = { notification: { orderId: limited.id } };
    await tick();
    for (let attempt = 2; attempt <= 5; attempt++) {
      await due(limitedJob);
      await tick();
    }
    const failed = await db.pushDelivery.findFirstOrThrow({ where: limitedJob });
    assert.equal(failed.attempts, 5);
    assert.equal(failed.outcome, 'FAILED');
    assert.equal(failed.nextAttempt, null);

    const cancelled = await create(b, shopB);
    await tick();
    const beforeCancel = sent.length;
    await api(b, '/orders/' + cancelled.id, 'PATCH', { status: 'CANCELLED' });
    await due({ notification: { orderId: cancelled.id } });
    await tick();
    assert.equal(sent.length, beforeCancel);
    assert.equal(
      await db.pushDelivery.count({
        where: { notification: { orderId: cancelled.id }, outcome: 'SUPERSEDED' },
      }),
      1,
    );
    console.log('PASS retries: 429 capped at 5 attempts, cancelled order suppresses stale push');

    reply = () => Response.json({ data: expired });
    await create(b, shopB);
    await tick();
    assert.equal(await device(mb.id), null);
    reply = () => Response.json({ data: { status: 'ok', id: 'expired-ticket' } });
    await create(a, shopA);
    await tick();
    await due({ ticketId: 'expired-ticket' });
    await tick();
    assert.equal(await device(ma.id), null);
    console.log(
      'PASS Expo mock: 503 preserves order, retry retains eventId, invalid tokens removed on send and receipt',
    );

    reply = () => new Response(null, { status: 429 });
    await transition(delayed, 'PREPARING', { etaMinutes: 15 });
    await tick();
    assert.equal(
      await db.pushDelivery.count({ where: { bindingId: original.id, outcome: null } }),
      1,
    );
    await put({ ...da, auth: b });
    await api(a, '/devices/' + da.id, 'DELETE', undefined, 204);
    assert.equal((await device(da.id)).recipient, 'student:' + students.B);
    assert.equal(await db.pushDelivery.count({ where: { bindingId: original.id } }), 0);
    await put({ ...da, auth: b, token: dbb.token });
    assert.equal(await device(dbb.id), null);
    await put(da);
    await api(a, '/auth/logout', 'POST', undefined, 204);
    assert.equal(await device(da.id), null);
    await list(a, '', 401);
    const fresh = await openSession(db, students.A);
    const count = sent.length;
    await transition(delayed, 'DELIVERING');
    await tick();
    assert.ok(
      (await list(fresh)).items.some((n) => n.orderId === delayed.id && n.type === 'DELIVERING'),
    );
    assert.equal(sent.length, count);
    await put({ ...da, auth: fresh });
    process.env.EXPO_PUSH_ENABLED = 'false';
    await transition(delayed, 'ARRIVED');
    await tick();
    assert.ok(
      (await list(fresh)).items.some((n) => n.type === 'ARRIVED' && n.orderId === delayed.id),
    );
    assert.equal(sent.length, count);
    console.log(
      'PASS devices: account switch, token rotation, stale delete, logout, inbox without push',
    );
  } finally {
    globalThis.fetch = http;
    if (enabled === undefined) delete process.env.EXPO_PUSH_ENABLED;
    else process.env.EXPO_PUSH_ENABLED = enabled;
    await db.pushDevice.deleteMany({ where: { deviceId: { in: ids } } });
    await db.authSession.deleteMany();
  }
}
