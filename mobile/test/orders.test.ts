import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';
import { groupOf, newestOrders, orderSchema, payments, vnd } from '../src/features/orders/model';
import { orderDetail, orderList } from '../src/features/orders/api';
import { setOrderSession } from '../src/features/orders/session';
import { queryClient } from '../src/shared/api/client';

const { examples } = parse(readFileSync('../docs/api/openapi.yaml', 'utf8')).components;
const completed = orderSchema.parse(examples.COD_COMPLETED.value);
const active = orderSchema.parse(examples.QR_ARRIVED.value);
const session = (id: string) => ({ user: { id, role: 'STUDENT' as const }, accessToken: 'test' });

test('OpenAPI examples cover seven statuses and preserve prices and payment states', () => {
  for (const name of ['COD_PENDING', 'COD_PREPARING', 'COD_DELIVERING', 'QR_ARRIVED']) {
    assert.equal(groupOf(orderSchema.parse(examples[name].value).status), 'active');
  }
  for (const name of ['COD_COMPLETED', 'QR_COMPLETED', 'COD_CANCELLED', 'COD_REJECTED']) {
    assert.equal(groupOf(orderSchema.parse(examples[name].value).status), 'closed');
  }
  assert.equal(
    completed.items.reduce((n, i) => n + i.unitPrice * i.quantity, 0) + completed.deliveryFee,
    109000,
  );
  assert.equal(vnd(completed.total), '109.000 ₫');
  assert.equal(payments[completed.paymentStatus], 'Đã thanh toán');
  assert.equal(
    payments[orderSchema.parse(examples.QR_REPORTED.value).paymentStatus],
    'Chờ quán xác nhận',
  );
  assert.equal(vnd(0), '0 ₫');
  assert.throws(() => orderSchema.parse({ ...completed, items: [] }));
});
test('Newest first with a stable ID tie-breaker, no duplicate or outdated version', () => {
  const recent = { ...completed, id: 'b', createdAt: '2026-12-11T00:00:00Z' };
  const tied = { ...recent, id: 'a' };
  assert.deepEqual(
    newestOrders([completed, recent, tied, { ...tied, version: 1 }, active], 'closed'),
    [tied, recent, completed],
  );
  assert.deepEqual(
    newestOrders([active, { ...completed, id: active.id, version: active.version + 1 }], 'active'),
    [],
  );
});
test('Switching accounts clears both lists and details, including in-flight responses', async () => {
  const a = session('a'),
    b = session('b');
  setOrderSession(a);
  const list = orderList(a, 'active');
  assert.notDeepEqual(list.queryKey, orderList(a, 'closed').queryKey);
  assert.notDeepEqual(list.queryKey, orderList(b, 'active').queryKey);
  queryClient.setQueryData(list.queryKey, {
    pages: [{ items: [active], nextCursor: null }],
    pageParams: [undefined],
  });
  const detail = orderDetail(a, completed.id);
  queryClient.setQueryData(detail.queryKey, completed);
  let finish!: () => void;
  const blocked = new Promise<void>((resolve) => {
    finish = resolve;
  });
  const pending = queryClient.fetchQuery({
    ...detail,
    queryFn: async () => {
      await blocked;
      return completed;
    },
  });
  setOrderSession(b);
  finish();
  await assert.rejects(pending);
  assert.equal(queryClient.getQueryData(detail.queryKey), undefined);
  assert.equal(queryClient.getQueryData(list.queryKey), undefined);
  assert.equal(queryClient.getQueryData(orderDetail(b, completed.id).queryKey), undefined);
  queryClient.setQueryData(orderDetail(b, active.id).queryKey, active);
  setOrderSession(null);
  assert.equal(queryClient.getQueryCache().getAll().length, 0);
});
