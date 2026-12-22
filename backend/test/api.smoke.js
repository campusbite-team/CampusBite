const assert = require('node:assert/strict');
const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const restaurantId = id(1);
const shop = '/shops/' + restaurantId;

async function request(base, tokens, path, method = 'GET', body, status = 200) {
  const access = path.startsWith('/shops/')
    ? path.startsWith('/shops/' + id(11))
      ? tokens.other
      : tokens.owner
    : tokens.student;
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + access,
      ...(path === '/orders' && method === 'POST'
        ? { 'Idempotency-Key': crypto.randomUUID() }
        : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  assert.equal(res.status, status, method + ' ' + path + ' returned ' + res.status);
  return data;
}
async function smoke(base, tokens) {
  const call = (...args) => request(base, tokens, ...args);
  const page = await call('/restaurants?limit=1');
  assert.equal(page.items.length, 1);
  assert.ok(page.nextCursor);
  const next = await call('/restaurants?limit=1&cursor=' + page.nextCursor);
  assert.notEqual(page.items[0].id, next.items[0].id);
  assert.equal((await call('/restaurants?openOnly=true')).items.length, 2);
  assert.equal((await call('/restaurants?q=' + encodeURIComponent('Cơm'))).items.length, 1);
  assert.equal((await call('/restaurants?q=com%20tam')).items.length, 1);
  await call('/restaurants?q=' + 'a'.repeat(101), 'GET', undefined, 400);
  assert.equal(
    (await call('/restaurants?area=' + encodeURIComponent('Ký túc xá khu A'))).items.length,
    1,
  );
  assert.equal((await call('/restaurants/' + restaurantId)).deliveryFee, 5000);
  assert.equal((await call('/restaurants/' + restaurantId + '/dishes')).length, 3);
  await call('/restaurants/' + id(99), 'GET', undefined, 404);
  await call('/orders/' + id(99), 'GET', undefined, 404);
  const pickupPointId = (await call('/pickup-points')).find((p) => p.name.startsWith('Cổng B2')).id;
  const input = {
    restaurantId,
    pickupPointId,
    paymentMethod: 'COD',
    expectedTotal: 115000,
    note: 'Gọi khi đến',
    items: [{ dishId: id(3), quantity: 2, note: 'Không hành' }],
  };
  const create = (patch = {}, status = 201) =>
    call('/orders', 'POST', { ...input, ...patch }, status);
  for (const patch of [
    { items: [] },
    { studentId: id(22) },
    { items: [...input.items, ...input.items] },
    { pickupPointId: id(99) },
    { items: [{ dishId: id(13), quantity: 1 }] },
    { items: [{ dishId: id(3), quantity: 99 }] },
  ])
    await create(patch, 400);
  await create({ items: [{ dishId: id(7), quantity: 1 }] }, 409);
  assert.equal((await create({ expectedTotal: 1 }, 409)).currentTotal, 115000);
  await call(shop, 'PATCH', { isOpen: false });
  try {
    await create({}, 409);
  } finally {
    await call(shop, 'PATCH', { isOpen: true });
  }
  const order = await create();
  assert.equal(order.total, 115000);
  assert.equal(order.subtotal, 110000);
  assert.equal(order.deliveryFee, 5000);
  assert.equal(order.paymentStatus, 'UNPAID');
  assert.equal(order.items[0].note, 'Không hành');
  assert.equal(order.version, 1);
  const path = '/orders/' + order.id;
  await call('/shops/' + id(11) + path, 'PATCH', { status: 'PREPARING', etaMinutes: 20 }, 403);
  const advance = (status, extra = {}, expected = 200) =>
    call(shop + path, 'PATCH', { status, ...extra }, expected);
  await advance('PREPARING', {}, 400);
  await advance('PREPARING', { etaMinutes: 17 }, 400);
  const skipped = await advance('DELIVERING', {}, 409);
  assert.equal(skipped.code, 'INVALID_TRANSITION');
  assert.equal(skipped.currentStatus, 'PENDING');
  await advance('DONE', {}, 400);
  await advance('CANCELLED', {}, 403);
  const accepted = await advance('PREPARING', { etaMinutes: 20 });
  assert.equal(Date.parse(accepted.etaAt) - Date.parse(accepted.history[1].at), 1200000);
  const lateCancel = await call(path, 'PATCH', { status: 'CANCELLED' }, 409);
  assert.equal(lateCancel.code, 'INVALID_TRANSITION');
  assert.equal(lateCancel.currentStatus, 'PREPARING');
  await call(path, 'PATCH', { status: 'COMPLETED' }, 403);
  await advance('PREPARING', { etaMinutes: 15 }, 409);
  await advance('DELIVERING');
  await advance('ARRIVED');
  const completed = await advance('COMPLETED');
  assert.equal(completed.version, 5);
  assert.equal(completed.paymentStatus, 'PAID');
  assert.deepEqual(
    completed.history.map((e) => e.status),
    ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED'],
  );
  assert.ok((await call(shop + '/orders?status=COMPLETED')).some((o) => o.id === order.id));
  assert.ok((await call(shop + '/summary')).revenueToday >= 115000);
  const rejected = shop + '/orders/' + (await create()).id;
  await call(rejected, 'PATCH', { status: 'REJECTED' }, 400);
  const r = await call(rejected, 'PATCH', { status: 'REJECTED', reason: 'Hết món' });
  assert.equal(r.history[1].reason, 'Hết món');
  const cancel = '/orders/' + (await create()).id;
  await call(cancel, 'PATCH', { status: 'CANCELLED' });
  await call(shop + cancel, 'PATCH', { status: 'PREPARING', etaMinutes: 15 }, 409);
  const race = '/orders/' + (await create()).id;
  const responses = await Promise.all(
    [
      ['', { status: 'CANCELLED' }],
      [shop, { status: 'PREPARING', etaMinutes: 15 }],
    ].map(([prefix, body]) =>
      fetch(base + prefix + race, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (prefix ? tokens.owner : tokens.student),
        },
        body: JSON.stringify(body),
      }),
    ),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  const winner = await call(race);
  assert.equal(winner.history.length, 2);
  const conflict = await responses.find((r) => r.status === 409).json();
  assert.equal(conflict.code, 'INVALID_TRANSITION');
  assert.equal(conflict.currentStatus, winner.status);
  console.log('PASS INVALID_TRANSITION and currentStatus including concurrent cancel/accept');
  await call(shop + '/dishes/' + id(13), 'PATCH', { price: 20000 }, 404);
  await call(shop + '/dishes', 'POST', { name: 'X', price: -1 }, 400);
  const dish = await call(shop + '/dishes', 'POST', { name: 'Món thử', price: 35000 }, 201);
  const receipt = await create({ items: [{ dishId: dish.id, quantity: 2 }], expectedTotal: 75000 });
  await call(shop + '/dishes/' + dish.id, 'PATCH', {
    name: 'Đã đổi',
    price: 39000,
    isAvailable: false,
  });
  const qr = shop + '/orders/' + id(6);
  await call(qr, 'PATCH', { status: 'DELIVERING' });
  await call(qr, 'PATCH', { status: 'ARRIVED' });
  const qrPayment = async (orderId, action, version, token, expected = 200) => {
    const prefix = action === 'confirm' ? '/shops/me' : '';
    const res = await fetch(base + prefix + '/orders/' + orderId + '/payment/' + action, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(version !== undefined ? { 'If-Match': version } : {}),
      },
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json();
    if (expected)
      assert.equal(res.status, expected, action + ' returned ' + res.status + ' ' + data.code);
    return { status: res.status, data };
  };
  const { student, owner, other } = tokens;
  const qrId = id(6);
  const report = (version, expected = 200) => qrPayment(qrId, 'report', version, student, expected);
  const confirm = (version, expected = 200) => qrPayment(qrId, 'confirm', version, owner, expected);
  const blocked = await call(qr, 'PATCH', { status: 'COMPLETED' }, 409);
  assert.equal(blocked.code, 'INVALID_TRANSITION');
  assert.equal(blocked.currentStatus, 'ARRIVED');
  await qrPayment(qrId, 'report', '"4"', undefined, 401);
  await qrPayment(qrId, 'report', '"4"', owner, 403);
  await qrPayment(qrId, 'confirm', '"4"', student, 403);
  await qrPayment(qrId, 'confirm', '"4"', other, 403);
  await report(undefined, 400);
  await report('4', 400);
  assert.equal((await report('"2"', 412)).data.currentVersion, 4);
  assert.equal((await confirm('"4"', 409)).data.code, 'PAYMENT_CONFLICT');
  await qrPayment(receipt.id, 'report', '"1"', student, 409);
  const reported = (await report('"4"')).data;
  assert.equal(reported.paymentStatus, 'REPORTED');
  assert.equal(reported.status, 'ARRIVED');
  assert.equal(reported.version, 5);
  assert.deepEqual((await report('"5"')).data, reported);
  assert.equal((await report('"4"', 412)).data.code, 'STALE_ORDER');
  await call(qr, 'PATCH', { status: 'COMPLETED' }, 409);
  const pair = await Promise.all([confirm('"5"', 0), confirm('"5"', 0)]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 412]);
  const paid = pair.find((r) => r.status === 200).data;
  assert.equal(pair.find((r) => r.status === 412).data.currentVersion, 6);
  assert.equal(paid.status, 'ARRIVED');
  assert.equal(paid.paymentStatus, 'PAID');
  assert.equal(paid.version, 6);
  assert.deepEqual(paid.history, reported.history);
  assert.deepEqual((await confirm('"6"')).data, paid);
  const qrCompleted = await call(qr, 'PATCH', { status: 'COMPLETED' });
  assert.equal(qrCompleted.paymentStatus, 'PAID');
  assert.equal(qrCompleted.status, 'COMPLETED');
  assert.equal(qrCompleted.history.length, 5);
  assert.equal(qrCompleted.version, 7);
  // New QR order without a seeded payment, for shop 2.
  const fresh = await create({
    restaurantId: id(11),
    items: [{ dishId: id(13), quantity: 1 }],
    paymentMethod: 'QR',
    expectedTotal: 35000,
  });
  await qrPayment(fresh.id, 'report', '"1"', student, 409);
  await call('/shops/' + id(11) + '/orders/' + fresh.id, 'PATCH', {
    status: 'PREPARING',
    etaMinutes: 15,
  });
  await qrPayment(fresh.id, 'report', '"2"', student);
  await qrPayment(fresh.id, 'confirm', '"3"', owner, 403);
  const second = await qrPayment(fresh.id, 'confirm', '"3"', other);
  assert.equal(second.data.paymentStatus, 'PAID');
  assert.equal(second.data.status, 'PREPARING');
  console.log(
    'PASS QR report/confirm, both shops, retry, stale/concurrent requests, COD and unpaid QR guards, completion',
  );

  await call('/nope', 'GET', undefined, 404);
  console.log(
    'PASS HTTP filters, totals, ownership, validation, ETA, COD, rejection, cancellation, concurrent accept/cancel',
  );
  return { receipt, completed, dish, qrCompleted, secondId: fresh.id };
}

async function verifyRestart(base, tokens, { receipt, completed, dish, qrCompleted }) {
  for (const order of [receipt, completed, qrCompleted])
    assert.deepEqual(await request(base, tokens, '/orders/' + order.id), order);
  const updated = (await request(base, tokens, shop + '/dishes')).find((d) => d.id === dish.id);
  assert.equal(updated.price, 39000);
  assert.equal(updated.isAvailable, false);
  assert.equal(receipt.items[0].unitPrice, 35000);
  assert.equal(receipt.total, 75000);
  console.log(
    'PASS fresh API process: order, total 75000, original price 35000, history, payment and unavailable dish at 39000',
  );
}
module.exports = { smoke, verifyRestart };
