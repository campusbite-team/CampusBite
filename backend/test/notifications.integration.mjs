import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NotificationWorker } from '../dist/modules/notifications/notification.worker.js';
import { cleanOrders, seedOrder, session, students } from './order-fixtures.mjs';

export async function checkNotifications(app, db, base) {
  const worker = app.get(NotificationWorker);
  const tick = () => worker.runOnce();
  const shopA = randomUUID(),
    shopB = randomUUID();
  const sid = randomUUID();
  const a = session(students.A, 'STUDENT', 3600, { sid }).accessToken;
  const b = session(students.B).accessToken;
  const merchantA = session(randomUUID(), 'SHOP', 3600, { shopId: shopA }).accessToken;
  const merchantB = session(randomUUID(), 'SHOP', 3600, { shopId: shopB }).accessToken;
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
      headers: { Authorization: 'Bearer ' + auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, expected, method + ' ' + path.split('?')[0]);
    if (expected === 200) return res.json();
  }
  const put = ({ auth, id, token }) =>
    api(auth, '/devices/' + id, 'PUT', { expoPushToken: token }, 204);
  const list = (auth, query = '', status = 200) =>
    api(auth, '/notifications' + query, 'GET', undefined, status);
  const device = (id) => db.pushDevice.findUnique({ where: { deviceId: id } });
  const create = (tx, studentId, restaurantId) =>
    seedOrder(tx, studentId, 'COD_PENDING', {
      restaurantId,
      note: 'PRIVATE',
      history: { create: { version: 1, status: 'PENDING' } },
    });
  const transition = (row, status, version, extra = {}) =>
    db.order.update({
      where: { id: row.id },
      data: {
        status,
        version,
        ...extra,
        history: { create: { status, version, reason: 'PRIVATE' } },
      },
    });
  const due = (where) => db.pushDelivery.updateMany({ where, data: { nextAttempt: new Date(0) } });
  const checkPush = async (user, order, type) => {
    const item = (await list(user.auth)).items.find(
      (n) => n.orderId === order.id && n.type === type,
    );
    assert.ok(item, type);
    assert.deepEqual(Object.keys(item).sort(), ['createdAt', 'id', 'isRead', 'orderId', 'type']);
    const push = sent.find((m) => m.data.eventId === item.id);
    assert.ok(push);
    assert.equal(push.to, user.token);
    assert.deepEqual(push.data, { eventId: item.id, orderId: order.id, type });
    assert.deepEqual(Object.keys(push).sort(), ['body', 'data', 'title', 'to']);
    for (const field of ['PRIVATE', order.customerPhone, order.pickupPointName, order.customerName])
      assert.ok(!JSON.stringify(push).includes(field));
    return push;
  };

  // Prevent the worker from touching any unrelated fixture or contacting Expo.
  assert.equal(await db.orderEvent.count(), 0, 'Use an empty integration database');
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
  let revoked;
  try {
    await list('invalid', '', 401);
    await api(a, '/devices/bad', 'PUT', { expoPushToken: da.token }, 400);
    await api(a, '/devices/' + da.id, 'PUT', { expoPushToken: da.token, recipient: shopB }, 400);
    await api(a, '/devices/' + da.id, 'PUT', { expoPushToken: 'bad' }, 400);
    for (const d of devices) await put(d);
    const original = await device(da.id);
    await Promise.all([put(da), put(da)]);
    assert.equal((await device(da.id)).id, original.id);
    await assert.rejects(
      db.$transaction(async (tx) => {
        await create(tx, students.A, shopA);
        await tick();
        throw Error('rollback');
      }),
      /rollback/,
    );
    await tick();
    assert.equal(sent.length, 0);
    assert.deepEqual(await list(merchantA), { items: [], nextCursor: null });

    const first = await create(db, students.A, shopA);
    const second = await create(db, students.B, shopB);
    await Promise.all([tick(), tick()]);
    await tick();
    assert.equal(sent.length, 2);
    await checkPush(ma, first, 'NEW_ORDER');
    await checkPush(mb, second, 'NEW_ORDER');
    assert.equal((await list(a)).items.length, 0);
    await transition(first, 'PREPARING', 2, { etaAt: new Date('2026-12-20T04:15:00Z') });
    await transition(second, 'REJECTED', 2);
    await tick();
    assert.match((await checkPush(da, first, 'PREPARING')).body, /11:15/);
    await checkPush(dbb, second, 'REJECTED');
    for (const [version, status] of [
      [3, 'DELIVERING'],
      [4, 'ARRIVED'],
    ]) {
      await transition(first, status, version);
      await tick();
      await checkPush(da, first, status);
    }
    await transition(first, 'COMPLETED', 5);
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
    await due({ ticketId: { not: null } });
    await tick();
    assert.equal(await db.pushDelivery.count({ where: { outcome: 'PROVIDER_ACCEPTED' } }), 6);
    assert.equal(sent.length, 6);
    console.log(
      'PASS notifications: 2 shops, 2 students, 5 events, ETA, rollback, concurrent replay, privacy and inbox',
    );

    reply = () => new Response(null, { status: 503 });
    const delayed = await create(db, students.A, shopA);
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
    const limited = await create(db, students.B, shopB);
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

    const cancelled = await create(db, students.B, shopB);
    await tick();
    const beforeCancel = sent.length;
    await transition(cancelled, 'CANCELLED', 2);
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
    await create(db, students.B, shopB);
    await tick();
    assert.equal(await device(mb.id), null);
    reply = () => Response.json({ data: { status: 'ok', id: 'expired-ticket' } });
    await create(db, students.A, shopA);
    await tick();
    await due({ ticketId: 'expired-ticket' });
    await tick();
    assert.equal(await device(ma.id), null);
    console.log(
      'PASS Expo mock: 503 preserves order, retry retains eventId, invalid tokens removed on send and receipt',
    );

    reply = () => new Response(null, { status: 429 });
    await transition(delayed, 'PREPARING', 2, { etaAt: new Date() });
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
    revoked = (await device(da.id)).sessionId;
    await api(a, '/auth/logout', 'POST', undefined, 204);
    assert.equal(await device(da.id), null);
    await list(session(students.A, 'STUDENT', 7200, { sid }).accessToken, '', 401);
    const fresh = session(students.A, 'STUDENT', 3600, { sid: randomUUID() }).accessToken;
    const count = sent.length;
    await transition(delayed, 'DELIVERING', 3);
    await tick();
    assert.ok(
      (await list(fresh)).items.some((n) => n.orderId === delayed.id && n.type === 'DELIVERING'),
    );
    assert.equal(sent.length, count);
    await put({ ...da, auth: fresh });
    process.env.EXPO_PUSH_ENABLED = 'false';
    await transition(delayed, 'ARRIVED', 4);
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
    await cleanOrders(db);
    await db.pushDevice.deleteMany({ where: { deviceId: { in: ids } } });
    if (revoked) await db.revokedSession.deleteMany({ where: { sessionId: revoked } });
  }
}
