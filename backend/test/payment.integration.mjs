import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const shop1 = id(1);
const pickupB2 = id(2);
const dishSpecial = id(3);

export function checkPaymentDocs(swagger, contract) {
  const getPath = '/orders/{orderId}/payment';
  const getOp = swagger.paths['/api/v1' + getPath].get;
  assert.ok(getOp, getPath + ' GET missing');
  assert.ok(
    getOp.security.some((s) => 'bearer' in s),
    getPath + ' bearer security missing',
  );
  const getHeaders = (getOp.parameters ?? []).filter((p) => p.in === 'header');
  assert.equal(getHeaders.length, 0, getPath + ' GET must not require header parameters');
  for (const status of Object.keys(contract.paths[getPath].get.responses)) {
    assert.ok(getOp.responses[status], getPath + ' ' + status);
  }
  assert.ok(!getOp.responses['412'], getPath + ' GET must not declare 412');

  for (const path of [
    '/orders/{orderId}/payment/report',
    '/shops/me/orders/{orderId}/payment/confirm',
    '/shops/me/orders/{orderId}/payment/reject',
  ]) {
    const op = swagger.paths['/api/v1' + path].post;
    assert.ok(op, path + ' POST missing');
    const headers = (op.parameters ?? []).filter((p) => p.in === 'header');
    const versions = headers.filter((p) => p.name.toLowerCase() === 'if-match');
    assert.equal(versions.length, 1, path + ' If-Match header');
    assert.equal(versions[0].required, true, path + ' If-Match required');
    assert.ok(!headers.some((p) => p.name.toLowerCase() === 'authorization'), path);
    assert.ok(
      op.security.some((s) => 'bearer' in s),
      path + ' bearer security missing',
    );
    for (const status of Object.keys(contract.paths[path].post.responses)) {
      assert.ok(op.responses[status], path + ' ' + status);
    }
  }

  const rejectSchema = swagger.components.schemas.RejectPaymentDto;
  assert.ok(rejectSchema, 'RejectPaymentDto missing in Swagger');
  assert.deepEqual(rejectSchema.required, ['reason']);
  assert.equal(rejectSchema.properties.reason.type, 'string');
  assert.equal(rejectSchema.properties.reason.minLength, 1);
  assert.equal(rejectSchema.properties.reason.maxLength, 200);

  const paymentSchema = swagger.components.schemas.Payment;
  const specPayment = contract.components.schemas.Payment;
  assert.deepEqual(
    Object.keys(paymentSchema.properties).sort(),
    Object.keys(specPayment.properties).sort(),
  );
  assert.deepEqual([...paymentSchema.required].sort(), [...specPayment.required].sort());
  assert.deepEqual(paymentSchema.properties.testOnly.enum, [true]);
  console.log('PASS Swagger payment routes, headers, RejectPaymentDto and Payment schema');
}

async function call(base, path, { method = 'GET', token, body, headers = {}, expected } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10000),
  });
  const data = res.status === 204 ? undefined : await res.json();
  if (expected !== undefined) {
    const allowed = Array.isArray(expected) ? expected : [expected];
    assert.ok(
      allowed.includes(res.status),
      `${method} ${path} returned ${res.status} (${data?.code}), expected ${allowed.join('/')}`,
    );
  }
  return { status: res.status, data, headers: res.headers };
}

export async function checkPayments(base, tokens, db) {
  const { student, owner, other } = tokens;
  const createOrder = async (paymentMethod) => {
    const { data } = await call(base, '/orders', {
      method: 'POST',
      token: student,
      headers: { 'Idempotency-Key': randomUUID() },
      body: {
        restaurantId: shop1,
        pickupPointId: pickupB2,
        paymentMethod,
        expectedTotal: 60000,
        items: [{ dishId: dishSpecial, quantity: 1 }],
      },
      expected: 201,
    });
    return data;
  };
  const acceptOrder = async (orderId) => {
    const { data } = await call(base, `/shops/me/orders/${orderId}`, {
      method: 'PATCH',
      token: owner,
      body: { status: 'PREPARING', etaMinutes: 20 },
      expected: 200,
    });
    return data;
  };
  const readQr = (orderId, token, expected) =>
    call(base, `/orders/${orderId}/payment`, { token, expected });
  const paymentAction = (orderId, action, version, token, body, expected) => {
    const prefix = action === 'report' ? '' : '/shops/me';
    return call(base, `${prefix}/orders/${orderId}/payment/${action}`, {
      method: 'POST',
      token,
      headers: version !== undefined ? { 'If-Match': version } : {},
      body,
      expected,
    });
  };

  // Invalid UUID format must return VALIDATION_ERROR on orderId.
  for (const check of [
    readQr('not-a-uuid', student, 400),
    paymentAction('not-a-uuid', 'report', '"1"', student, undefined, 400),
    paymentAction('not-a-uuid', 'reject', '"1"', owner, { reason: 'Thiếu mã' }, 400),
  ]) {
    const { data } = await check;
    assert.equal(data.code, 'VALIDATION_ERROR');
    assert.equal(data.errors?.[0]?.field, 'orderId');
  }

  // COD order must never expose QR or accept payment reconciliation actions.
  const codOrder = await acceptOrder((await createOrder('COD')).id);
  assert.equal((await readQr(codOrder.id, student, 409)).data.code, 'PAYMENT_CONFLICT');
  assert.equal(
    (await paymentAction(codOrder.id, 'report', `"${codOrder.version}"`, student, undefined, 409))
      .data.code,
    'PAYMENT_CONFLICT',
  );
  assert.equal(
    (await paymentAction(codOrder.id, 'confirm', `"${codOrder.version}"`, owner, undefined, 409))
      .data.code,
    'PAYMENT_CONFLICT',
  );
  assert.equal(
    (
      await paymentAction(
        codOrder.id,
        'reject',
        `"${codOrder.version}"`,
        owner,
        { reason: 'Đơn COD' },
        409,
      )
    ).data.code,
    'PAYMENT_CONFLICT',
  );
  assert.equal(await db.payment.count({ where: { orderId: codOrder.id } }), 0);

  // QR order before acceptance, cancelled, and rejected must never expose QR.
  const cancelledQr = await createOrder('QR');
  assert.equal((await readQr(cancelledQr.id, student, 409)).data.code, 'PAYMENT_CONFLICT');
  assert.equal(await db.payment.count({ where: { orderId: cancelledQr.id } }), 0);
  await call(base, `/orders/${cancelledQr.id}`, {
    method: 'PATCH',
    token: student,
    body: { status: 'CANCELLED' },
    expected: 200,
  });
  assert.equal((await readQr(cancelledQr.id, student, 409)).data.code, 'PAYMENT_CONFLICT');
  assert.equal(await db.payment.count({ where: { orderId: cancelledQr.id } }), 0);

  const rejectedQr = await createOrder('QR');
  await call(base, `/shops/me/orders/${rejectedQr.id}`, {
    method: 'PATCH',
    token: owner,
    body: { status: 'REJECTED', reason: 'Hết món' },
    expected: 200,
  });
  assert.equal((await readQr(rejectedQr.id, student, 409)).data.code, 'PAYMENT_CONFLICT');
  assert.equal(await db.payment.count({ where: { orderId: rejectedQr.id } }), 0);

  // Accepted QR order opens Payment atomically with expected reference and amount.
  const pendingQr = await createOrder('QR');
  const acceptedQr = await acceptOrder(pendingQr.id);
  assert.equal(acceptedQr.version, 2);
  const storedBefore = await db.payment.findUniqueOrThrow({ where: { orderId: acceptedQr.id } });
  assert.equal(storedBefore.amount, acceptedQr.total);
  assert.equal(storedBefore.reference, acceptedQr.code);
  assert.ok(storedBefore.qrPayload.startsWith('CAMPUSBITE-TEST:'));
  assert.equal(storedBefore.testOnly, true);
  assert.equal(storedBefore.confirmedAt, null);
  assert.equal(storedBefore.confirmedById, null);

  // Before #29, accepting a QR order did not create its Payment row.
  const legacyQr = await acceptOrder((await createOrder('QR')).id);
  const legacyPayment = await db.payment.delete({ where: { orderId: legacyQr.id } });
  const legacyReads = await Promise.all(
    Array.from({ length: 8 }, () => readQr(legacyQr.id, student)),
  );
  assert.deepEqual(
    legacyReads.map(({ status }) => status),
    Array(8).fill(200),
  );
  for (const { data } of legacyReads) {
    assert.deepEqual(data, {
      orderId: legacyQr.id,
      amount: legacyQr.total,
      reference: legacyQr.code,
      qrPayload: legacyPayment.qrPayload,
      testOnly: true,
    });
  }
  assert.equal(await db.payment.count({ where: { orderId: legacyQr.id } }), 0);
  const legacyReported = (
    await paymentAction(legacyQr.id, 'report', `"${legacyQr.version}"`, student, undefined, 200)
  ).data;
  const legacyPaid = (
    await paymentAction(
      legacyQr.id,
      'confirm',
      `"${legacyReported.version}"`,
      owner,
      undefined,
      200,
    )
  ).data;
  assert.equal(legacyPaid.paymentStatus, 'PAID');
  assert.deepEqual(legacyPaid.history, legacyQr.history);
  const legacyAudit = await db.payment.findUniqueOrThrow({ where: { orderId: legacyQr.id } });
  assert.equal(legacyAudit.confirmedById, id(21));
  assert.ok(legacyAudit.confirmedAt);
  console.log('PASS concurrent QR reads for an older order and confirmation creates its audit row');

  const qrRes = await readQr(acceptedQr.id, student, 200);
  assert.match(qrRes.headers.get('cache-control') ?? '', /no-store/);
  assert.deepEqual(qrRes.data, {
    orderId: acceptedQr.id,
    amount: acceptedQr.total,
    reference: acceptedQr.code,
    qrPayload: storedBefore.qrPayload,
    testOnly: true,
  });

  // Auth & role/shop cross-access guards.
  await readQr(acceptedQr.id, undefined, 401);
  await readQr(acceptedQr.id, owner, 403);
  await readQr(id(99), student, 404);
  await paymentAction(acceptedQr.id, 'reject', '"2"', undefined, { reason: 'Thiếu' }, 401);
  await paymentAction(acceptedQr.id, 'reject', '"2"', student, { reason: 'Thiếu' }, 403);
  await paymentAction(acceptedQr.id, 'reject', '"2"', other, { reason: 'Thiếu' }, 403);
  await paymentAction(id(99), 'reject', '"2"', owner, { reason: 'Thiếu' }, 404);

  // Cannot confirm or reject while UNPAID.
  assert.equal(
    (await paymentAction(acceptedQr.id, 'confirm', '"2"', owner, undefined, 409)).data.code,
    'PAYMENT_CONFLICT',
  );
  assert.equal(
    (await paymentAction(acceptedQr.id, 'reject', '"2"', owner, { reason: 'Chưa báo chuyển' }, 409))
      .data.code,
    'PAYMENT_CONFLICT',
  );

  // Student reports transfer; QR stays readable while awaiting shop verification (S07W).
  const reported = (await paymentAction(acceptedQr.id, 'report', '"2"', student, undefined, 200))
    .data;
  assert.equal(reported.paymentStatus, 'REPORTED');
  assert.equal(reported.status, 'PREPARING');
  assert.equal(reported.version, 3);
  assert.deepEqual(reported.history, acceptedQr.history);
  assert.deepEqual((await readQr(acceptedQr.id, student, 200)).data, qrRes.data);

  // Repeat report at current version is idempotent; stale If-Match returns 412.
  assert.deepEqual(
    (await paymentAction(acceptedQr.id, 'report', '"3"', student, undefined, 200)).data,
    reported,
  );
  const staleReport = (await paymentAction(acceptedQr.id, 'report', '"2"', student, undefined, 412))
    .data;
  assert.equal(staleReport.code, 'STALE_ORDER');
  assert.equal(staleReport.currentVersion, 3);

  // Reject payload validation errors.
  for (const invalidBody of [
    {},
    { reason: '   ' },
    { reason: 'x'.repeat(201) },
    { reason: 'Hợp lệ', extra: true },
  ]) {
    const { data } = await paymentAction(acceptedQr.id, 'reject', '"3"', owner, invalidBody, 400);
    assert.equal(data.code, 'VALIDATION_ERROR');
  }
  await paymentAction(acceptedQr.id, 'reject', '3', owner, { reason: 'Thiếu ngoặc kép' }, 400);

  // Valid rejection returns order to UNPAID with reason, without altering delivery status/history.
  const reason = 'Quán chưa thấy giao dịch có mã này.';
  const rejected = (
    await paymentAction(acceptedQr.id, 'reject', '"3"', owner, { reason: `  ${reason}  ` }, 200)
  ).data;
  assert.equal(rejected.paymentStatus, 'UNPAID');
  assert.equal(rejected.paymentRejectionReason, reason);
  assert.equal(rejected.status, 'PREPARING');
  assert.equal(rejected.version, 4);
  assert.deepEqual(rejected.history, acceptedQr.history);
  assert.deepEqual((await readQr(acceptedQr.id, student, 200)).data, qrRes.data);

  // Student re-reports on the same order; rejection reason clears.
  const reReported = (await paymentAction(acceptedQr.id, 'report', '"4"', student, undefined, 200))
    .data;
  assert.equal(reReported.paymentStatus, 'REPORTED');
  assert.equal(reReported.paymentRejectionReason, undefined);
  assert.equal(reReported.status, 'PREPARING');
  assert.equal(reReported.version, 5);
  assert.deepEqual(reReported.history, acceptedQr.history);

  // Concurrent confirm vs reject with the same If-Match: exactly one wins.
  const race = await Promise.all([
    paymentAction(acceptedQr.id, 'confirm', '"5"', owner, undefined),
    paymentAction(acceptedQr.id, 'reject', '"5"', owner, { reason: 'Tranh chấp đồng thời' }),
  ]);
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 412]);
  const winner = race.find((r) => r.status === 200).data;
  const loser = race.find((r) => r.status === 412).data;
  assert.equal(loser.code, 'STALE_ORDER');
  assert.equal(loser.currentVersion, 6);

  let paid = winner;
  if (winner.paymentStatus === 'UNPAID') {
    const again = (await paymentAction(acceptedQr.id, 'report', '"6"', student, undefined, 200))
      .data;
    assert.equal(again.version, 7);
    paid = (await paymentAction(acceptedQr.id, 'confirm', '"7"', owner, undefined, 200)).data;
  }
  assert.equal(paid.paymentStatus, 'PAID');
  assert.equal(paid.paymentRejectionReason, undefined);
  assert.equal(paid.status, 'PREPARING');
  assert.deepEqual(paid.history, acceptedQr.history);

  // Once PAID: QR closes, confirm is idempotent, and reject can never reverse PAID.
  assert.equal((await readQr(acceptedQr.id, student, 409)).data.code, 'PAYMENT_CONFLICT');
  const confirmedAudit = await db.payment.findUniqueOrThrow({ where: { orderId: paid.id } });
  assert.deepEqual(
    (await paymentAction(acceptedQr.id, 'confirm', `"${paid.version}"`, owner, undefined, 200))
      .data,
    paid,
  );
  assert.deepEqual(
    await db.payment.findUniqueOrThrow({ where: { orderId: paid.id } }),
    confirmedAudit,
  );
  assert.equal(
    (
      await paymentAction(
        acceptedQr.id,
        'reject',
        `"${paid.version}"`,
        owner,
        { reason: 'Thử đảo giao dịch' },
        409,
      )
    ).data.code,
    'PAYMENT_CONFLICT',
  );

  // Keep a separate accepted unpaid QR order to test cross-student HTTP 403 after restart
  // (auth.integration.mjs already exhausted the first process's IP login limit).
  const crossCheckOrder = await acceptOrder((await createOrder('QR')).id);

  console.log(
    'PASS payments: QR gated to accepted orders, reject/re-report, concurrent confirm/reject, no PAID reversal',
  );
  return {
    paidOrderId: paid.id,
    paidOrder: paid,
    crossCheckOrderId: crossCheckOrder.id,
    crossCheckVersion: crossCheckOrder.version,
  };
}

export async function verifyPaymentsRestart(base, tokens, db, state) {
  const { student, owner } = tokens;
  const studentView = (
    await call(base, `/orders/${state.paidOrderId}`, { token: student, expected: 200 })
  ).data;
  const shopView = (
    await call(base, `/shops/me/orders/${state.paidOrderId}`, { token: owner, expected: 200 })
  ).data;
  assert.deepEqual(studentView, state.paidOrder);
  assert.deepEqual(shopView, state.paidOrder);
  assert.equal(
    (await call(base, `/orders/${state.paidOrderId}/payment`, { token: student, expected: 409 }))
      .data.code,
    'PAYMENT_CONFLICT',
  );

  const stored = await db.payment.findUniqueOrThrow({ where: { orderId: state.paidOrderId } });
  assert.equal(stored.confirmedById, id(21));
  assert.ok(stored.confirmedAt);

  // Verify cross-student HTTP 403 on GET /payment and POST /payment/report in the fresh API process.
  const email = `qr-other-${randomUUID()}@example.invalid`;
  const password = randomBytes(16).toString('hex');
  await call(base, '/auth/register', {
    method: 'POST',
    body: { email, password, name: 'Sinh viên khác', phone: '0987654321' },
    expected: 201,
  });
  const otherSession = (
    await call(base, '/auth/login', {
      method: 'POST',
      body: { email, password },
      expected: 200,
    })
  ).data;
  try {
    const crossRead = await call(base, `/orders/${state.crossCheckOrderId}/payment`, {
      token: otherSession.accessToken,
      expected: 403,
    });
    assert.equal(crossRead.data.code, 'FORBIDDEN');
    const crossReport = await call(base, `/orders/${state.crossCheckOrderId}/payment/report`, {
      method: 'POST',
      token: otherSession.accessToken,
      headers: { 'If-Match': `"${state.crossCheckVersion}"` },
      expected: 403,
    });
    assert.equal(crossReport.data.code, 'FORBIDDEN');
  } finally {
    await call(base, '/auth/logout', {
      method: 'POST',
      token: otherSession.accessToken,
      expected: 204,
    });
  }
  console.log(
    'PASS payments after restart: persisted PAID state for both roles, audit columns, cross-student HTTP 403',
  );
}
