import assert from 'node:assert/strict';
import test from 'node:test';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import {
  assertCanReadQr,
  buildQrPaymentData,
  normalizeRejectionReason,
  parseIfMatchVersion,
  presentPayment,
  resolvePaymentAction,
  type PaymentAction,
} from '../src/modules/payments/payment.rules';

const ALL_STATUSES: OrderStatus[] = [
  'PENDING',
  'PREPARING',
  'DELIVERING',
  'ARRIVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
];
const ACTIVE_STATUSES = new Set<OrderStatus>(['PREPARING', 'DELIVERING', 'ARRIVED']);
const PAYMENT_METHODS: PaymentMethod[] = ['COD', 'QR'];
const PAYMENT_STATUSES: PaymentStatus[] = ['UNPAID', 'REPORTED', 'PAID'];

test('parseIfMatchVersion accepts quoted positive safe integers and rejects invalid headers', () => {
  assert.equal(parseIfMatchVersion('"1"'), 1);
  assert.equal(parseIfMatchVersion('"42"'), 42);
  for (const invalid of [
    undefined,
    '',
    '1',
    '"0"',
    '"-1"',
    '"01"',
    '"1.5"',
    '"abc"',
    '"9007199254740992"',
  ]) {
    assert.throws(
      () => parseIfMatchVersion(invalid),
      (error: { status?: number; response?: { code?: string; errors?: { field: string }[] } }) =>
        error.status === 400 &&
        error.response?.code === 'VALIDATION_ERROR' &&
        error.response?.errors?.[0]?.field === 'If-Match',
      String(invalid),
    );
  }
});

test('normalizeRejectionReason trims valid input and enforces 1..200 code points', () => {
  assert.equal(normalizeRejectionReason('  Chưa nhận được tiền  '), 'Chưa nhận được tiền');
  assert.equal(normalizeRejectionReason('a'.repeat(200)), 'a'.repeat(200));
  assert.equal(normalizeRejectionReason('🍜'.repeat(200)), '🍜'.repeat(200));
  for (const invalid of [undefined, null, 123, '', '   ', 'a'.repeat(201), '🍜'.repeat(201)]) {
    assert.throws(
      () => normalizeRejectionReason(invalid),
      (error: { status?: number; response?: { code?: string; errors?: { field: string }[] } }) =>
        error.status === 400 &&
        error.response?.code === 'VALIDATION_ERROR' &&
        error.response?.errors?.[0]?.field === 'reason',
      String(invalid),
    );
  }
});

test('assertCanReadQr allows only active unpaid or reported QR orders', () => {
  for (const paymentMethod of PAYMENT_METHODS) {
    for (const status of ALL_STATUSES) {
      for (const paymentStatus of PAYMENT_STATUSES) {
        const order = { paymentMethod, status, paymentStatus };
        const allowed =
          paymentMethod === 'QR' && ACTIVE_STATUSES.has(status) && paymentStatus !== 'PAID';
        if (allowed) {
          assert.doesNotThrow(
            () => assertCanReadQr(order),
            `${paymentMethod} ${status} ${paymentStatus}`,
          );
        } else {
          assert.throws(
            () => assertCanReadQr(order),
            (error: { status?: number; response?: { code?: string } }) =>
              error.status === 409 && error.response?.code === 'PAYMENT_CONFLICT',
            `${paymentMethod} ${status} ${paymentStatus}`,
          );
        }
      }
    }
  }
});

test('resolvePaymentAction enforces QR lifecycle, idempotency and no reversal of PAID', () => {
  const actions: PaymentAction[] = ['report', 'confirm', 'reject'];
  for (const action of actions) {
    for (const paymentMethod of PAYMENT_METHODS) {
      for (const status of ALL_STATUSES) {
        for (const paymentStatus of PAYMENT_STATUSES) {
          const order = { paymentMethod, status, paymentStatus };
          const label = `${action} ${paymentMethod} ${status} ${paymentStatus}`;

          if (paymentMethod === 'QR' && action === 'report' && paymentStatus === 'REPORTED') {
            assert.deepEqual(resolvePaymentAction(order, action), { noop: true }, label);
          } else if (paymentMethod === 'QR' && action === 'confirm' && paymentStatus === 'PAID') {
            assert.deepEqual(resolvePaymentAction(order, action), { noop: true }, label);
          } else if (
            paymentMethod === 'QR' &&
            ACTIVE_STATUSES.has(status) &&
            action === 'report' &&
            paymentStatus === 'UNPAID'
          ) {
            assert.deepEqual(
              resolvePaymentAction(order, action),
              { noop: false, nextStatus: 'REPORTED' },
              label,
            );
          } else if (
            paymentMethod === 'QR' &&
            ACTIVE_STATUSES.has(status) &&
            action === 'confirm' &&
            paymentStatus === 'REPORTED'
          ) {
            assert.deepEqual(
              resolvePaymentAction(order, action),
              { noop: false, nextStatus: 'PAID' },
              label,
            );
          } else if (
            paymentMethod === 'QR' &&
            ACTIVE_STATUSES.has(status) &&
            action === 'reject' &&
            paymentStatus === 'REPORTED'
          ) {
            assert.deepEqual(
              resolvePaymentAction(order, action),
              { noop: false, nextStatus: 'UNPAID' },
              label,
            );
          } else {
            assert.throws(
              () => resolvePaymentAction(order, action),
              (error: { status?: number; response?: { code?: string } }) =>
                error.status === 409 && error.response?.code === 'PAYMENT_CONFLICT',
              label,
            );
          }
        }
      }
    }
  }
});

test('buildQrPaymentData and presentPayment omit internal audit fields', () => {
  const order = {
    id: '00000000-0000-4000-8000-000000000099',
    code: 'CBTEST99',
    total: 109000,
  };
  const created = buildQrPaymentData(order);
  assert.deepEqual(created, {
    orderId: order.id,
    amount: 109000,
    reference: 'CBTEST99',
    qrPayload: 'CAMPUSBITE-TEST:CBTEST99',
    testOnly: true,
  });

  const presented = presentPayment({
    ...created,
    confirmedById: '00000000-0000-4000-8000-000000000021',
    confirmedAt: new Date(),
  } as typeof created);
  assert.deepEqual(Object.keys(presented).sort(), [
    'amount',
    'orderId',
    'qrPayload',
    'reference',
    'testOnly',
  ]);
  assert.equal(presented.testOnly, true);
  assert.ok(presented.qrPayload.startsWith('CAMPUSBITE-TEST:'));
});
