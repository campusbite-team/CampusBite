import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

function post(base, token, body, key, path = '/orders') {
  return fetch(base + path, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      ...(key !== undefined ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
}

async function result(request, expected, code) {
  const response = await request;
  const data = await response.json();
  assert.equal(response.status, expected, response.url + ' ' + (data.code ?? ''));
  if (code) assert.equal(data.code, code);
  return data;
}

function counts(db) {
  return db.$transaction([
    db.order.count(),
    db.orderLine.count(),
    db.orderEvent.count(),
    db.payment.count(),
  ]);
}

export async function checkCheckout(base, tokens, db, contract) {
  const { student, owner } = tokens;
  const examples = (operation) => operation.requestBody.content['application/json'].examples;
  const previewOp = contract.paths['/orders/preview'].post;
  const cart = examples(previewOp).cart.value;
  const quotes = previewOp.responses['200'].content['application/json'].examples;
  const {
    COD: { value: cod },
    QR: { value: qr },
  } = examples(contract.paths['/orders'].post);
  const preview = (body, status = 200, code) =>
    result(post(base, student, body, undefined, '/orders/preview'), status, code);
  const place = (body, key = randomUUID(), status = 201, code) =>
    result(post(base, student, body, key), status, code);
  const initial = await counts(db);
  const quote = await preview(cart);
  assert.deepEqual(quote, quotes.withFee.value);
  assert.equal(quote.total, 55000 + 49000 + 5000);
  const [first, second] = cart.items;
  const updateShop = (data) => db.restaurant.update({ where: { id: cart.restaurantId }, data });
  const updateDish = (id, data) => db.dish.update({ where: { id }, data });
  const user = await db.user.findUniqueOrThrow({
    where: { email: 'student1@example.invalid' },
    select: { id: true, name: true, phone: true },
  });
  const updateContact = (data) => db.user.update({ where: { id: user.id }, data });

  for (const key of [undefined, 'not-a-uuid', '']) {
    const error = await result(post(base, student, cod, key), 400, 'VALIDATION_ERROR');
    assert.equal(error.errors[0].field, 'Idempotency-Key');
  }
  await result(post(base, owner, cod, randomUUID()), 403, 'FORBIDDEN');
  await result(post(base, owner, cart, undefined, '/orders/preview'), 403, 'FORBIDDEN');
  await preview(cod, 400, 'VALIDATION_ERROR');
  const invalid = async (patch, field) => {
    const error = await place({ ...cod, ...patch }, randomUUID(), 400, 'VALIDATION_ERROR');
    assert.ok(
      error.errors.some((e) => e.field === field),
      field,
    );
  };
  for (const quantity of [0, -1, 1.5, '1', 21])
    await invalid({ items: [{ ...first, quantity }] }, 'items.0.quantity');
  for (const items of [[], [null], [[]], Array(11).fill(first)]) await invalid({ items }, 'items');
  await invalid({ items: [first, null] }, 'items.1');
  await invalid({ items: [first, first] }, 'items.1.dishId');
  await invalid({ items: [{ ...first, unitPrice: 1 }] }, 'items.0.unitPrice');
  await invalid({ items: [{ ...first, note: null }] }, 'items.0.note');
  await invalid(
    { items: [{ ...first, dishId: '00000000-0000-4000-8000-000000000013' }] },
    'items.0.dishId',
  );
  for (const pickupPointId of [undefined, null, randomUUID()])
    await invalid({ pickupPointId }, 'pickupPointId');
  await invalid({ paymentMethod: 'CARD' }, 'paymentMethod');
  await invalid({ note: null }, 'note');
  await invalid({ customer: { name: 'X' } }, 'customer');
  await invalid({ expectedTotal: undefined }, 'expectedTotal');
  await place({ ...cod, restaurantId: randomUUID() }, randomUUID(), 404, 'NOT_FOUND');
  await updateContact({ phone: 'incorrect' });
  await invalid({}, 'customer.phone');
  await updateContact({ phone: user.phone, name: '   ' });
  await invalid({}, 'customer.name');
  await updateContact({ name: user.name });

  await updateShop({ isOpen: false });
  await preview(cart, 409, 'SHOP_CLOSED');
  await place(cod, randomUUID(), 409, 'SHOP_CLOSED');
  await updateShop({ isOpen: true, deliveryFeeEnabled: false });
  assert.deepEqual(await preview(cart), quotes.free.value);
  assert.equal((await place(cod, randomUUID(), 409, 'TOTAL_CHANGED')).currentTotal, 104000);
  await updateShop({ deliveryFeeEnabled: true });
  await updateDish(first.dishId, { price: 60000 });
  assert.equal((await place(cod, randomUUID(), 409, 'TOTAL_CHANGED')).currentTotal, 114000);
  assert.equal((await preview(cart)).total, 114000);
  await updateDish(first.dishId, { price: 55000 });
  await updateDish(first.dishId, { isHidden: true });
  await updateDish(second.dishId, { isAvailable: false });
  for (const failure of [
    await preview(cart, 409, 'DISH_UNAVAILABLE'),
    await place(cod, randomUUID(), 409, 'DISH_UNAVAILABLE'),
  ]) {
    assert.deepEqual(failure.dishIds, [first.dishId, second.dishId]);
    assert.deepEqual(Object.keys(failure).sort(), ['code', 'dishIds', 'message']);
  }
  await updateDish(first.dishId, { isHidden: false });
  await updateDish(second.dishId, { isAvailable: true });
  const changed = await place({ ...cod, expectedTotal: 1 }, randomUUID(), 409, 'TOTAL_CHANGED');
  assert.equal(changed.currentTotal, 109000);
  assert.deepEqual(await counts(db), initial);
  console.log(
    'PASS preview, cart validation, contact, hidden/sold-out lines, fees and totals; no partial writes',
  );

  const key = randomUUID();
  const body = { ...cod, note: 'Gọi khi đến' };
  const [order, duplicate] = await Promise.all([place(body, key), place(body, key)]);
  assert.deepEqual(duplicate, order);
  assert.equal(order.status, 'PENDING');
  assert.equal(order.paymentStatus, 'UNPAID');
  assert.equal(order.version, 1);
  assert.match(order.code, /^CB.+/);
  assert.ok(!('idempotencyKey' in order || 'requestHash' in order));
  assert.equal(order.note, body.note);
  assert.deepEqual(order.customer, { name: user.name, phone: user.phone });
  assert.deepEqual(order.history, [{ status: 'PENDING', at: order.createdAt }]);
  for (const [field, value] of Object.entries(quote)) assert.deepEqual(order[field], value, field);
  const pending = await result(
    fetch(base + '/shops/me/orders?status=PENDING', {
      headers: { Authorization: 'Bearer ' + owner },
    }),
    200,
  );
  assert.deepEqual(
    pending.items.find((o) => o.id === order.id),
    order,
  );
  const [orders, lines, events, payments] = initial;
  assert.deepEqual(await counts(db), [orders + 1, lines + 2, events + 1, payments]);

  // Resolve the saved request before re-checking today's menu, fees or contact details.
  await updateDish(first.dishId, { price: 60000, isAvailable: false });
  await updateShop({ isOpen: false, deliveryFee: 9000 });
  await updateContact({ name: 'Đã thay đổi' });
  const reordered = Object.fromEntries(Object.entries(body).reverse());
  assert.deepEqual(await place(reordered, key.toUpperCase()), order);
  for (const patch of [
    { note: 'Khác' },
    { pickupPointId: randomUUID() },
    { restaurantId: randomUUID() },
    { items: [second, first] },
    { items: [{ ...first, note: 'Khác' }, second] },
    { items: [{ ...first, quantity: 2 }, second] },
    { paymentMethod: 'QR' },
    { expectedTotal: 1 },
  ])
    await place({ ...body, ...patch }, key, 409, 'KEY_REUSED');
  await updateContact({ name: user.name });
  await updateShop({ isOpen: true, deliveryFee: 5000 });
  await updateDish(first.dishId, { price: 55000, isAvailable: true });
  assert.deepEqual(await counts(db), [orders + 1, lines + 2, events + 1, payments]);
  console.log(
    'PASS shop sees one PENDING receipt for 109000 VND, concurrent retry and saved snapshots',
  );

  const raceKey = randomUUID();
  const pair = await Promise.all([
    post(base, student, cod, raceKey),
    post(base, student, qr, raceKey),
  ]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [201, 409]);
  const winner = await pair.find((r) => r.status === 201).json();
  const rejected = await pair.find((r) => r.status === 409).json();
  assert.equal(rejected.code, 'KEY_REUSED');
  assert.deepEqual(await place(winner.paymentMethod === 'COD' ? cod : qr, raceKey), winner);
  assert.deepEqual(await counts(db), [orders + 2, lines + 4, events + 2, payments]);

  // Lose the response body after commit, as when a connection drops just before the receipt arrives.
  const lostKey = randomUUID();
  const lost = await post(base, student, qr, lostKey);
  assert.equal(lost.status, 201);
  await lost.body.cancel();
  const saved = await db.order.findUniqueOrThrow({
    where: { studentId_idempotencyKey: { studentId: user.id, idempotencyKey: lostKey } },
  });
  const recovered = await place(qr, lostKey);
  assert.equal(recovered.id, saved.id);
  assert.equal(recovered.paymentMethod, 'QR');
  assert.equal(recovered.status, 'PENDING');
  assert.ok(!('qrPayload' in recovered || 'payment' in recovered));
  await result(
    fetch(base + '/orders/' + recovered.id + '/payment/report', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + student, 'If-Match': '"1"' },
    }),
    409,
    'PAYMENT_CONFLICT',
  );
  const expected = [orders + 3, lines + 6, events + 3, payments];
  assert.deepEqual(await counts(db), expected);
  console.log('PASS concurrent different payloads, lost QR response, no QR before acceptance');
  return { key, body, order };
}

export async function verifyCheckoutRestart(base, tokens, db, { key, body, order }) {
  const before = await counts(db);
  assert.deepEqual(await result(post(base, tokens.student, body, key), 201), order);
  assert.deepEqual(await counts(db), before);
  console.log('PASS same checkout key after API restart returns original receipt without writes');

  const accepted = await result(
    fetch(base + '/shops/me/orders/' + order.id, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + tokens.owner, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'PREPARING', etaMinutes: 15 }),
    }),
    200,
  );
  assert.equal(accepted.status, 'PREPARING');
  const after = await counts(db);
  assert.deepEqual(await result(post(base, tokens.student, body, key), 201), accepted);
  assert.deepEqual(await counts(db), after);
  console.log('PASS replay after shop acceptance preserves current status and history');
}
