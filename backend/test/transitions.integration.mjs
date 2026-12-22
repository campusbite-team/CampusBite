import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Store } from '../dist/store.js';
import { vietnamDay } from '../dist/modules/orders/transitions.js';

const studentPath = '/orders/{orderId}';
const shopPath = '/shops/me/orders/{orderId}';

export function checkTransitionDocs(swagger, contract) {
  for (const path of ['/shops/me', '/shops/me/orders', studentPath, shopPath]) {
    const route = swagger.paths['/api/v1' + path];
    for (const method of path.includes('{orderId}') ? ['get', 'patch'] : ['get']) {
      const op = route[method];
      const expected = contract.paths[path][method];
      for (const code of Object.keys(expected.responses))
        assert.ok(op.responses[code], path + ' ' + code);
      assert.deepEqual(
        op.parameters.map((p) => p.name).sort(),
        (expected.parameters ?? []).map((p) => p.name).sort(),
      );
    }
  }
  const action = swagger.paths['/api/v1' + shopPath].patch.requestBody.content['application/json'];
  assert.deepEqual(action.schema, contract.components.schemas.Action);
  assert.deepEqual(
    action.examples,
    contract.paths[shopPath].patch.requestBody.content['application/json'].examples,
  );
  const cancel = swagger.components.schemas.UpdateOrderStatusDto;
  assert.deepEqual(cancel.properties.status.enum, ['CANCELLED']);
  assert.deepEqual(cancel.required, ['status']);
  console.log('PASS Swagger shop order routes, oneOf actions, examples and student cancellation');
}

// Exercise the production write inside a transaction that fails immediately before commit.
// Another connection (like #30's worker) must never observe the rolled-back status or event.
async function rollbackCheck(db, pending) {
  const event = { where: { orderId: pending.id, status: 'PREPARING' } };
  const store = new Store({
    $transaction: (write) =>
      db.$transaction(async (tx) => {
        const next = await write(tx);
        assert.equal(next.status, 'PREPARING');
        assert.equal(await tx.orderEvent.count(event), 1);
        assert.equal(await db.orderEvent.count(event), 0);
        throw new Error('simulate rollback before commit');
      }),
  });
  await assert.rejects(
    store.transitionOrder(
      pending.id,
      { status: 'PREPARING', etaMinutes: 20 },
      { shopId: pending.restaurantId },
    ),
    /simulate rollback before commit/,
  );
  assert.equal(await db.orderEvent.count(event), 0);
}

export async function checkTransitions(base, tokens, db, contract) {
  const { student, owner, other } = tokens;
  const cod =
    contract.paths['/orders'].post.requestBody.content['application/json'].examples.COD.value;
  const examples = contract.paths[shopPath].patch.requestBody.content['application/json'].examples;
  const call = async (path, token, body, statuses = [200]) => {
    const create = path === '/orders';
    const res = await fetch(base + path, {
      method: create ? 'POST' : body ? 'PATCH' : 'GET',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json',
        ...(create ? { 'Idempotency-Key': randomUUID() } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    assert.ok(statuses.includes(res.status), path + ' returned ' + res.status + ' ' + data.code);
    if (res.status === 400) assert.equal(data.code, 'VALIDATION_ERROR');
    if (res.status === 403) assert.equal(data.code, 'FORBIDDEN');
    if (res.status === 404) assert.equal(data.code, 'NOT_FOUND');
    if (res.status === 409) assert.equal(data.code, 'INVALID_TRANSITION');
    return data;
  };
  const place = () => call('/orders', student, cod, [201]);
  const patch = (id, body, statuses) => call('/shops/me/orders/' + id, owner, body, statuses);
  const cancel = (id, statuses) =>
    call('/orders/' + id, student, { status: 'CANCELLED' }, statuses);
  const both = async (order) => {
    assert.deepEqual(await call('/orders/' + order.id, student), order);
    assert.deepEqual(await call('/shops/me/orders/' + order.id, owner), order);
  };
  const events = (id) =>
    db.orderEvent.findMany({ where: { orderId: id }, orderBy: { version: 'asc' } });
  const pending = await place();
  const id = pending.id;
  await both(pending);
  await call('/shops/me/orders/' + id, other, undefined, [404]);
  await call('/shops/me/orders/' + id, other, examples.reject.value, [403]);
  await call('/shops/me/orders/' + id, student, undefined, [403]);
  await call('/shops/me/orders/not-a-uuid', owner, undefined, [400]);
  await call('/orders/' + id, student, { status: 'CANCELLED', reason: 'X' }, [400]);

  for (const [input, field] of [
    ...[undefined, 0, 10, 21, 31, '20', null].map((etaMinutes) => [
      { status: 'PREPARING', etaMinutes },
      'etaMinutes',
    ]),
    ...[undefined, '', '   ', null, 5, 'a'.repeat(201)].map((reason) => [
      { status: 'REJECTED', reason },
      'reason',
    ]),
    [{ ...examples.accept.value, reason: 'X' }, 'reason'],
    [{ ...examples.reject.value, etaMinutes: 20 }, 'etaMinutes'],
    [{ status: 'ARRIVED', reason: null }, 'reason'],
    [{ status: 'DELIVERING', etaMinutes: 15 }, 'etaMinutes'],
    [{ status: 'COMPLETED', reason: 'X' }, 'reason'],
    [{ status: 'READY' }, 'status'],
    [{ status: 'ACCEPTED' }, 'status'],
    [{ ...examples.accept.value, shopId: pending.restaurantId }, 'shopId'],
  ]) {
    const error = await patch(id, input, [400]);
    assert.ok(
      error.errors.some((e) => e.field === field),
      field,
    );
  }
  await rollbackCheck(db, pending);
  await both(pending);
  assert.equal((await events(id)).length, 1);
  console.log(
    'PASS ownership, invalid action fields, no event visible to a worker before commit or after rollback',
  );

  const rejected = await patch(id, { status: 'REJECTED', reason: '  Hết món  ' });
  assert.equal(rejected.history[1].reason, 'Hết món');
  assert.ok(!('etaAt' in rejected));
  assert.equal((await cancel(id, [409])).currentStatus, 'REJECTED');
  await both(rejected);
  const cancelled = await cancel((await place()).id);
  assert.equal(cancelled.status, 'CANCELLED');
  assert.equal(
    (await patch(cancelled.id, examples.accept.value, [409])).currentStatus,
    'CANCELLED',
  );
  await both(cancelled);
  assert.equal((await events(cancelled.id)).length, 2);

  const contested = await place();
  const results = await Promise.all([
    patch(contested.id, examples.accept.value, [200, 409]),
    cancel(contested.id, [200, 409]),
  ]);
  const winner = results.find((x) => x.id === contested.id);
  const conflict = results.find((x) => x.code === 'INVALID_TRANSITION');
  assert.ok(winner && conflict);
  assert.ok(['PREPARING', 'CANCELLED'].includes(winner.status));
  assert.equal(winner.version, 2);
  assert.equal(conflict.currentStatus, winner.status);
  assert.deepEqual(
    (await events(winner.id)).map((e) => e.status),
    ['PENDING', winner.status],
  );
  await both(winner);
  console.log(
    'PASS rejection, cancellation and simultaneous accept/cancel: single winner and matching reloads',
  );

  const pagePath = '/shops/me/orders?status=PENDING&limit=1';
  const older = await place();
  const newer = await place();
  // Fix a tied timestamp to test the id tiebreaker without relying on database speed.
  const tied = new Date();
  await db.order.updateMany({
    where: { id: { in: [older.id, newer.id] } },
    data: { createdAt: tied },
  });
  const ids = [older.id, newer.id].sort();
  const first = await call(pagePath, owner);
  assert.equal(first.items.length, 1);
  assert.equal(first.items[0].id, ids[0]);
  assert.ok(first.nextCursor);
  const cursor = first.nextCursor;
  for (const [path, token] of [
    [pagePath + '&cursor=' + cursor, other],
    ['/shops/me/orders?cursor=' + cursor, owner],
    [pagePath + '&cursor=' + cursor + 'x', owner],
    ['/shops/me/orders?limit=51', owner],
    ['/shops/me/orders?status=READY', owner],
  ])
    await call(path, token, undefined, [400]);
  await cancel(ids[0]);
  const page2 = await call(pagePath + '&cursor=' + cursor, owner);
  assert.equal(page2.items[0].id, ids[1]);
  console.log(
    'PASS shop pages respect account, filter and tied timestamps even when an order leaves the list',
  );

  const profile = (token = owner) => call('/shops/me', token);
  const summary = () => call('/shops/me/summary', owner);
  const before = await profile();
  const otherCount = (await profile(other)).completedToday;
  const beforeSummary = await summary();
  assert.equal(before.restaurant.id, cod.restaurantId);
  assert.equal(before.completedToday, beforeSummary.completedToday);
  let last;
  for (const [index, etaMinutes] of [15, 20, 30].entries()) {
    const order = await place();
    if (index === 0) {
      const yesterday = new Date(vietnamDay().gte.getTime() - 60000);
      await db.order.update({
        where: { id: order.id },
        data: {
          createdAt: yesterday,
          updatedAt: yesterday,
          history: { updateMany: { where: { version: 1 }, data: { at: yesterday } } },
        },
      });
    }
    const accepted = await patch(order.id, { status: 'PREPARING', etaMinutes });
    const eta = accepted.etaAt;
    assert.equal(Date.parse(eta) - Date.parse(accepted.history[1].at), etaMinutes * 60000);
    assert.equal(accepted.history[1].at, accepted.updatedAt);
    assert.equal((await cancel(order.id, [409])).currentStatus, 'PREPARING');
    assert.equal((await patch(order.id, examples.arrive.value, [409])).currentStatus, 'PREPARING');
    await both(accepted);
    const sent = await patch(order.id, examples.depart.value);
    assert.equal(sent.etaAt, eta);
    assert.equal((await patch(order.id, examples.accept.value, [409])).currentStatus, 'DELIVERING');
    const arrived = await patch(order.id, examples.arrive.value);
    assert.equal(arrived.etaAt, eta);
    assert.equal(arrived.paymentStatus, 'UNPAID');
    assert.equal((await profile()).completedToday, before.completedToday + index);
    const pair = await Promise.all(
      [0, 1].map(() => patch(order.id, examples.complete.value, [200, 409])),
    );
    last = pair.find((x) => x.status === 'COMPLETED');
    assert.ok(last);
    assert.equal(pair.find((x) => x.code === 'INVALID_TRANSITION')?.currentStatus, 'COMPLETED');
    assert.equal(last.paymentStatus, 'PAID');
    assert.equal(last.version, 5);
    assert.equal(last.etaAt, eta);
    assert.equal(last.updatedAt, last.history.at(-1).at);
    assert.deepEqual(
      last.history.map((e) => e.status),
      ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED'],
    );
    assert.ok(
      last.history.every(
        (e, i) => i === 0 || Date.parse(e.at) >= Date.parse(last.history[i - 1].at),
      ),
    );
    const rows = await events(order.id);
    assert.deepEqual(
      rows.map((e) => e.version),
      [1, 2, 3, 4, 5],
    );
    assert.deepEqual(
      rows.map(({ status, at }) => ({ status, at: at.toISOString() })),
      last.history,
    );
    await both(last);
    assert.equal((await profile()).completedToday, before.completedToday + index + 1);
  }
  assert.equal((await profile(other)).completedToday, otherCount);
  const after = await summary();
  assert.equal(after.completedToday, before.completedToday + 3);
  assert.equal(after.revenueToday, beforeSummary.revenueToday + 3 * cod.expectedTotal);
  console.log(
    'PASS ETA 15/20/30, five committed events, COD, prior-day order and concurrent completion counted once',
  );
  return { last, rejected, cancelled };
}

export async function verifyTransitionsRestart(base, tokens, state) {
  for (const order of Object.values(state)) {
    const response = await fetch(base + '/shops/me/orders/' + order.id, {
      headers: { Authorization: 'Bearer ' + tokens.owner },
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), order);
  }
  console.log(
    'PASS restart preserves completed, rejected and cancelled receipts including ETA and reason',
  );
}
