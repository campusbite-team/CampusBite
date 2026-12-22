import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { VersioningType } from '@nestjs/common';
import { AppModule } from '../dist/app.module.js';
import {
  cleanOrders,
  createStudents,
  examples,
  openSession,
  seedOrder,
  seededId,
  students,
} from './order-fixtures.mjs';

export async function checkOrders(prisma, base, tokens) {
  let a;
  let b;
  async function get(path, token = a, status = 200, origin = base) {
    const res = await fetch(origin + '/orders' + path, {
      headers: token ? { Authorization: 'Bearer ' + token } : {},
    });
    assert.equal(res.status, status, path);
    if (status === 200 && !path.startsWith('/'))
      assert.match(res.headers.get('cache-control'), /no-store/);
    return res.json();
  }

  try {
    await createStudents(prisma);
    a = await openSession(prisma, students.A);
    b = await openSession(prisma, students.B);
    assert.equal((await get('', null, 401)).code, 'UNAUTHENTICATED');
    await get('', a + 'x', 401);
    await get('', await openSession(prisma, students.A, { expiresIn: -1 }), 401);
    await get('', tokens.owner, 403);
    assert.deepEqual(await get(''), { items: [], nextCursor: null });
    const other = await seedOrder(prisma, students.B, 'QR_COMPLETED');
    const first = await seedOrder(prisma, students.A, 'COD_COMPLETED');
    const rejected = await seedOrder(prisma, students.A, 'COD_REJECTED');
    const cancelled = await seedOrder(prisma, students.A, 'COD_CANCELLED', {
      createdAt: '2026-12-09T00:00:00Z',
    });
    for (const state of ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED'])
      await seedOrder(prisma, students.A, 'COD_' + state);
    const active = await get('?group=active');
    assert.deepEqual(active.items.map((x) => x.status).sort(), [
      'ARRIVED',
      'DELIVERING',
      'PENDING',
      'PREPARING',
    ]);
    assert.equal((await get('')).items.length, 7);
    assert.deepEqual(
      (await get('', b)).items.map((x) => x.id),
      [other.id],
    );
    assert.equal((await get('/' + other.id, a, 404)).code, 'NOT_FOUND');
    await get('/' + first.id, b, 404);
    await get('/' + randomUUID(), a, 404);
    await get('/' + first.id, null, 401);
    for (const path of [
      '/bad',
      '?limit=0',
      '?limit=51',
      '?limit=2.5',
      '?cursor=',
      '?group=other',
      '?studentId=' + students.B,
      '?group=active&group=closed',
    ]) {
      assert.equal((await get(path, a, 400)).code, 'VALIDATION_ERROR');
    }
    const page = await get('?group=closed&limit=1');
    const cursor = encodeURIComponent(page.nextCursor);
    await get('?group=closed&cursor=' + cursor, b, 400);
    await get('?group=active&cursor=' + cursor, a, 400);
    await get('?group=closed&cursor=' + cursor + 'x', a, 400);
    const rest = await get('?group=closed&cursor=' + cursor);
    assert.equal(rest.nextCursor, null);
    assert.deepEqual(
      [...page.items, ...rest.items].map((x) => x.id),
      [...[first.id, rejected.id].sort(), cancelled.id],
    );
    console.log('PASS  student access, grouping, stable pagination, invalid cursors');

    const receipt = await get('/' + first.id);
    const expected = examples.COD_COMPLETED.value;
    const normalize = (order) =>
      JSON.parse(
        JSON.stringify(order, (_key, value) =>
          typeof value === 'string' ? value.replace('.000Z', 'Z') : value,
        ),
      );
    assert.deepEqual(normalize(receipt), { ...expected, id: first.id, code: first.code });
    assert.equal(receipt.total, 109000);
    const menu = structuredClone(expected.items);
    menu[0].unitPrice += 9000;
    const newer = await seedOrder(prisma, students.A, 'COD_PENDING', {
      items: { create: menu.map((line, position) => ({ ...line, position })) },
      subtotal: 113000,
      total: 118000,
    });
    const purchasedAgain = await get('/' + newer.id);
    assert.equal(purchasedAgain.items[0].dishId, receipt.items[0].dishId);
    assert.equal(purchasedAgain.items[0].unitPrice, 64000);
    assert.deepEqual(await get('/' + first.id), receipt);
    const reopened = await NestFactory.create(AppModule, { logger: false });
    try {
      reopened.setGlobalPrefix('api');
      reopened.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
      await reopened.listen(0, '127.0.0.1');
      assert.deepEqual(
        await get('/' + first.id, a, 200, (await reopened.getUrl()) + '/api/v1'),
        receipt,
      );
    } finally {
      await reopened.close();
    }
    await checkCheckout(prisma, base, a, b, get);
    console.log('PASS  OpenAPI snapshot, receipt and history from a fresh API instance');
  } finally {
    await cleanOrders(prisma);
  }
}

async function checkCheckout(db, base, a, b, get) {
  const input = {
    restaurantId: seededId(1),
    pickupPointId: seededId(2),
    paymentMethod: 'COD',
    items: [{ dishId: seededId(3), quantity: 2 }],
  };
  const call = async (path, method, token, body, status) => {
    const headers = path === '/orders' ? { 'Idempotency-Key': randomUUID() } : {};
    const res = await fetch(base + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status, method + ' ' + path);
    return res.json();
  };
  const { total } = await call('/orders/preview', 'POST', b, input, 200);
  input.expectedTotal = total;
  const post = (token, status = 201) => call('/orders', 'POST', token, input, status);
  const cancel = (order, token, status, body = { status: 'CANCELLED' }) =>
    call('/orders/' + order.id, 'PATCH', token, body, status);
  await post(null, 401);
  const order = await post(b);
  assert.ok((await get('?group=active', b)).items.some((o) => o.id === order.id));
  await get('/' + order.id, a, 404);
  await cancel(order, null, 401);
  await cancel(order, a, 404);
  await cancel(order, b, 400, { status: 'CANCELLED', studentId: students.B });
  assert.equal((await get('/' + order.id, b)).version, 1);
  const receipt = await cancel(order, b, 200);
  assert.equal(receipt.version, 2);
  assert.equal(receipt.status, 'CANCELLED');
  assert.deepEqual(
    receipt.history.map((e) => e.status),
    ['PENDING', 'CANCELLED'],
  );
  assert.deepEqual(await get('/' + order.id, b), receipt);
  assert.ok((await get('?group=closed', b)).items.some((o) => o.id === order.id));
  assert.ok(!(await get('?group=active', b)).items.some((o) => o.id === order.id));
  const conflict = await cancel(order, b, 409);
  assert.equal(conflict.code, 'INVALID_TRANSITION');
  assert.equal(conflict.currentStatus, 'CANCELLED');
  assert.equal(await db.orderEvent.count({ where: { orderId: order.id } }), 2);
  console.log(
    'PASS JWT checkout, list, ownership, cancel, history, duplicate cancellation conflict',
  );
}
