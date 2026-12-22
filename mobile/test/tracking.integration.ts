import assert from 'node:assert/strict';
import { api, configureAuth, queryClient } from '../src/shared/api/client';
import {
  cancelOrder,
  isTransitionConflict,
  orderDetail,
  orderList,
} from '../src/features/orders/api';
import { orderSchema } from '../src/features/orders/model';

// Spawned by backend/test/integration.mjs against the isolated Nest API and migrated test schema.
async function checkTracking() {
  const url = process.env.ORDER_TEST_URL;
  const accessToken = process.env.ORDER_TEST_TOKEN;
  assert.ok(url && /^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/.test(url));
  const shopToken = process.env.ORDER_TEST_SHOP_TOKEN;
  assert.ok(accessToken && shopToken);
  api.defaults.baseURL = url;
  const id = (n: number) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
  const userId = id(20);
  configureAuth({
    accessToken: () => accessToken,
    epoch: () => 0,
    refresh: () => Promise.resolve(undefined),
  });
  const place = async () => {
    const cart = {
      restaurantId: id(1),
      pickupPointId: id(2),
      paymentMethod: 'COD',
      items: [{ dishId: id(3), quantity: 2 }],
    };
    const quote = await api.post<{ total: number }>('/orders/preview', cart);
    const created = await api.post(
      '/orders',
      { ...cart, expectedTotal: quote.data.total },
      { headers: { 'Idempotency-Key': crypto.randomUUID() } },
    );
    const order = orderSchema.parse(created.data);
    const list = await queryClient.fetchInfiniteQuery(orderList(userId, 'active'));
    assert.ok(list.pages[0].items.some((o) => o.id === order.id));
    const detail = orderDetail(userId, order.id);
    assert.equal((await queryClient.fetchQuery(detail)).status, 'PENDING');
    return { order, detail };
  };
  try {
    const { order, detail } = await place();
    await cancelOrder(userId, order.id);
    assert.equal(queryClient.getQueryData(detail.queryKey)?.status, 'CANCELLED');
    const saved = await queryClient.fetchQuery(detail);
    assert.deepEqual(
      saved.history.map((e) => e.status),
      ['PENDING', 'CANCELLED'],
    );
    const history = await queryClient.fetchInfiniteQuery(orderList(userId, 'closed'));
    assert.ok(history.pages[0].items.some((o) => o.id === order.id));
    const race = await place();
    await api.patch(
      '/shops/me/orders/' + race.order.id,
      { status: 'PREPARING', etaMinutes: 20 },
      { headers: { Authorization: 'Bearer ' + shopToken } },
    );
    await assert.rejects(cancelOrder(userId, race.order.id), isTransitionConflict);
    const accepted = await queryClient.fetchQuery(race.detail);
    assert.equal(accepted.status, 'PREPARING');
    assert.ok(accepted.etaAt);
    assert.equal(accepted.version, 2);
    console.log(
      'PASS mobile client + Nest + PostgreSQL: checkout, cancellation, history and 409 refresh with ETA',
    );
  } finally {
    queryClient.clear();
  }
}
checkTracking().catch((error: unknown) => {
  // Do not print Axios headers or test credentials.
  console.error(error instanceof Error ? error.message : 'Tracking integration failed');
  process.exitCode = 1;
});
