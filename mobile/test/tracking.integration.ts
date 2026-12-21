import assert from 'node:assert/strict';
import { api, queryClient } from '../src/shared/api/client';
import {
  cancelOrder,
  isTransitionConflict,
  orderDetail,
  orderList,
} from '../src/features/orders/api';
import { orderSchema } from '../src/features/orders/model';
import { setOrderSession } from '../src/features/orders/session';

// Spawned by backend/test/integration.mjs against the isolated Nest API and migrated test schema.
async function checkTracking() {
  const url = process.env.ORDER_TEST_URL;
  const accessToken = process.env.ORDER_TEST_TOKEN;
  assert.ok(url && /^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/.test(url));
  assert.ok(accessToken);
  api.defaults.baseURL = url;
  const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const session = { user: { id: id(20), role: 'STUDENT' as const }, accessToken };
  setOrderSession(session);
  const place = async () => {
    const created = await api.post(
      '/orders',
      {
        restaurantId: id(1),
        pickupPointId: id(2),
        paymentMethod: 'COD',
        expectedTotal: 115000,
        items: [{ dishId: id(3), quantity: 2 }],
      },
      { headers: { Authorization: 'Bearer ' + accessToken } },
    );
    const order = orderSchema.parse(created.data);
    const list = await queryClient.fetchInfiniteQuery(orderList(session, 'active'));
    assert.ok(list.pages[0].items.some((o) => o.id === order.id));
    const detail = orderDetail(session, order.id);
    assert.equal((await queryClient.fetchQuery(detail)).status, 'PENDING');
    return { order, detail };
  };
  try {
    const { order, detail } = await place();
    await cancelOrder(session, order.id);
    assert.equal(queryClient.getQueryData(detail.queryKey)?.status, 'CANCELLED');
    const saved = await queryClient.fetchQuery(detail);
    assert.deepEqual(
      saved.history.map((e) => e.status),
      ['PENDING', 'CANCELLED'],
    );
    const history = await queryClient.fetchInfiniteQuery(orderList(session, 'closed'));
    assert.ok(history.pages[0].items.some((o) => o.id === order.id));
    const race = await place();
    await api.patch('/shops/' + race.order.restaurantId + '/orders/' + race.order.id, {
      status: 'PREPARING',
      etaMinutes: 20,
    });
    await assert.rejects(cancelOrder(session, race.order.id), isTransitionConflict);
    const accepted = await queryClient.fetchQuery(race.detail);
    assert.equal(accepted.status, 'PREPARING');
    assert.ok(accepted.etaAt);
    assert.equal(accepted.version, 2);
    console.log(
      'PASS mobile client + Nest + PostgreSQL: checkout, cancellation, history and 409 refresh with ETA',
    );
  } finally {
    setOrderSession(null);
    queryClient.clear();
  }
}
checkTracking().catch((error: unknown) => {
  // Do not print Axios headers or test credentials.
  console.error(error instanceof Error ? error.message : 'Tracking integration failed');
  process.exitCode = 1;
});
