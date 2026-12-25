import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosError } from 'axios';
import { getQrPayment, writePayment } from '../src/features/payments/api';
import { canReconcilePayment, canReportPayment } from '../src/features/payments/model';
import { api } from '../src/shared/api/client';

const id = '00000000-0000-4000-8000-000000000006';
const unpaidQr = { paymentMethod: 'QR', paymentStatus: 'UNPAID', status: 'PREPARING' } as const;

test('payment actions follow accepted QR orders and the server payment state', () => {
  for (const status of ['PENDING', 'CANCELLED', 'REJECTED', 'COMPLETED']) {
    assert.equal(canReportPayment({ ...unpaidQr, status }), false);
    assert.equal(canReconcilePayment({ ...unpaidQr, status, paymentStatus: 'REPORTED' }), false);
  }
  for (const status of ['PREPARING', 'DELIVERING', 'ARRIVED']) {
    assert.equal(canReportPayment({ ...unpaidQr, status }), true);
    assert.equal(canReportPayment({ ...unpaidQr, status, paymentStatus: 'REPORTED' }), false);
    assert.equal(canReportPayment({ ...unpaidQr, status, paymentStatus: 'PAID' }), false);
    assert.equal(canReconcilePayment({ ...unpaidQr, status, paymentStatus: 'REPORTED' }), true);
    assert.equal(canReconcilePayment({ ...unpaidQr, status, paymentStatus: 'PAID' }), false);
  }
  assert.equal(canReportPayment({ ...unpaidQr, paymentMethod: 'COD' }), false);
});

test('the payment reminder returns after reconciliation rejects a transfer', () => {
  const preparing = { ...unpaidQr, status: 'PREPARING' } as const;
  const reported = { ...preparing, paymentStatus: 'REPORTED' } as const;
  const rejected = { ...reported, status: 'ARRIVED', paymentStatus: 'UNPAID' } as const;
  const paid = { ...rejected, paymentStatus: 'PAID' } as const;

  assert.deepEqual([preparing, reported, rejected, paid].map(canReportPayment), [
    true,
    false,
    true,
    false,
  ]);
});

test('QR reads validate the test payload and the current order; writes keep role and version', async (t) => {
  const previous = { adapter: api.defaults.adapter, baseURL: api.defaults.baseURL };
  t.after(() => Object.assign(api.defaults, previous));
  api.defaults.baseURL = 'https://fixture.invalid/api/v1';
  const viewed = { id, code: 'CB-NEW-ORDER', total: 65000, version: 3 };
  const payment = {
    orderId: id,
    reference: viewed.code,
    amount: viewed.total,
    qrPayload: 'CAMPUSBITE-TEST:CB-NEW-ORDER',
    testOnly: true,
  };
  const requests: { path?: string; version?: unknown; body?: unknown }[] = [];
  let fixture: unknown = payment;
  api.defaults.adapter = async (config) => {
    requests.push({
      path: config.url,
      version: config.headers.get('If-Match'),
      body: config.data && JSON.parse(config.data),
    });
    if (config.method === 'post' && config.url?.endsWith('/confirm')) {
      throw new AxiosError('Stale order', undefined, config, undefined, {
        status: 412,
        statusText: 'Precondition failed',
        headers: {},
        config,
        data: { code: 'STALE_ORDER', message: 'Đơn đã thay đổi.' },
      });
    }
    return { status: 200, statusText: 'OK', config, headers: {}, data: fixture };
  };
  const signal = new AbortController().signal;
  assert.deepEqual(await getQrPayment(viewed, signal), payment);
  for (const invalid of [
    { amount: 109000 },
    { reference: 'CB8842' },
    { testOnly: false },
    { qrPayload: 'NOT-A-TEST-QR' },
  ]) {
    fixture = { ...payment, ...invalid };
    await assert.rejects(getQrPayment(viewed, signal));
  }

  await writePayment(viewed, { kind: 'report' });
  await writePayment(viewed, { kind: 'reject', reason: '  Chưa thấy giao dịch  ' });
  await assert.rejects(writePayment(viewed, { kind: 'confirm' }), { status: 412 });
  assert.deepEqual(requests.slice(-3), [
    { path: `/orders/${id}/payment/report`, version: '"3"', body: undefined },
    {
      path: `/shops/me/orders/${id}/payment/reject`,
      version: '"3"',
      body: { reason: 'Chưa thấy giao dịch' },
    },
    { path: `/shops/me/orders/${id}/payment/confirm`, version: '"3"', body: undefined },
  ]);
});
