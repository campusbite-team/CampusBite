import assert from 'node:assert/strict';
import { AxiosError, type AxiosAdapter } from 'axios';
import { beginCheckout } from '../src/features/checkout/submit';
import { anonymousId, metrics, type Metric } from '../src/shared/analytics/metrics';
import { dialUrl, timeline } from '../src/features/orders/tracking';
import { api, configureAuth, queryClient } from '../src/shared/api/client';
import {
  cancelOrder,
  isTransitionConflict,
  orderDetail,
  orderList,
  trackingInterval,
} from '../src/features/orders/api';
import { orderSchema } from '../src/features/orders/model';

const offline: AxiosAdapter = async (config) => {
  throw new AxiosError('Simulated loss of connectivity', 'ERR_NETWORK', config);
};

// Observe only this checkout sample, excluding preview, tracking and the shop's API calls.
async function checkMeasurement(body: unknown) {
  const events: Metric[] = [];
  const tracker = metrics(
    { traffic: 'test', build_version: 'integration' },
    (event) => {
      events.push(event);
    },
    () => anonymousId(crypto.randomUUID()),
  );
  const stop = tracker.observe(api);
  const begin = (resume?: string) => beginCheckout(resume, api, tracker);
  const config = () => ({ headers: { 'Idempotency-Key': crypto.randomUUID() } });
  try {
    const placed = begin();
    const request = config();
    const response = await placed.submit(body, request);
    const order = orderSchema.parse(response.data);
    begin(); // Left the screen without submitting.
    await assert.rejects(begin().submit(body, { ...config(), adapter: offline }), {
      code: 'ERR_NETWORK',
    });
    const outcomes = () =>
      events.map((e) => (e.name === 'api_call' ? [e.endpoint, e.outcome] : e.name));
    const sample = [
      'checkout_started',
      ['orders', 'ok'],
      'order_created',
      'checkout_started',
      'checkout_started',
      ['orders', 'offline'],
    ];
    assert.deepEqual(outcomes(), sample);
    const starts = events.flatMap((e) => (e.name === 'checkout_started' ? [e.attempt_id] : []));
    assert.equal(new Set(starts).size, 3);
    assert.ok(events.some((e) => e.name === 'order_created' && e.attempt_id === starts[0]));
    const replay = await begin(placed.reference).submit(body, request);
    assert.equal(orderSchema.parse(replay.data).id, order.id);
    assert.deepEqual(outcomes(), [...sample, ['orders', 'ok']]);
    console.log(
      'PASS checkout metrics: 1/3 confirmed, 1/2 calls offline before replay, retry counted once per attempt',
    );
    return order;
  } finally {
    stop();
  }
}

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
  const place = async (measure = false) => {
    const cart = {
      restaurantId: id(1),
      pickupPointId: id(2),
      paymentMethod: 'COD',
      items: [{ dishId: id(3), quantity: 2 }],
    };
    const quote = await api.post<{ total: number }>('/orders/preview', cart);
    const body = { ...cart, expectedTotal: quote.data.total };
    const order = measure
      ? await checkMeasurement(body)
      : orderSchema.parse(
          (await api.post('/orders', body, { headers: { 'Idempotency-Key': crypto.randomUUID() } }))
            .data,
        );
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
    const race = await place(true);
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
    assert.equal(Date.parse(accepted.etaAt) - Date.parse(accepted.history[1].at), 20 * 60000);

    const change = async (id: string, data: Record<string, string>) => {
      const response = await api.patch('/shops/me/orders/' + id, data, {
        headers: { Authorization: 'Bearer ' + shopToken },
      });
      return orderSchema.parse(response.data);
    };
    const stages = ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED'];
    for (const status of stages.slice(2)) {
      const shop = await change(race.order.id, { status });
      if (status === 'DELIVERING') {
        // Fail one read after the shop advances. The student's last receipt must survive.
        const adapter = api.defaults.adapter;
        try {
          api.defaults.adapter = offline;
          await assert.rejects(queryClient.fetchQuery({ ...race.detail, retry: false }), {
            code: 'ERR_NETWORK',
          });
          assert.equal(queryClient.getQueryData(race.detail.queryKey)?.status, 'PREPARING');
        } finally {
          api.defaults.adapter = adapter;
        }
      }
      if (status === 'ARRIVED') queryClient.clear();
      const student = await queryClient.fetchQuery(race.detail);
      assert.equal(student.id, race.order.id);
      assert.equal(student.status, status);
      assert.equal(student.etaAt, accepted.etaAt);
      assert.deepEqual(student.history, shop.history);
      assert.deepEqual(
        student.history.map((e) => e.status),
        stages.slice(0, stages.indexOf(status) + 1),
      );
      assert.equal(timeline(student).find((step) => step.current)?.status, status);
      assert.equal(dialUrl(student), status === 'ARRIVED' ? 'tel:' + student.shopPhone : null);
      assert.equal(trackingInterval(student), status === 'COMPLETED' ? false : 10000);
      if (status === 'COMPLETED') assert.equal(student.paymentStatus, 'PAID');
    }
    const other = await place();
    await change(other.order.id, { status: 'REJECTED', reason: 'Hết món' });
    const rejected = await queryClient.fetchQuery(other.detail);
    assert.equal(rejected.status, 'REJECTED');
    assert.equal(rejected.history.at(-1)?.reason, 'Hết món');
    assert.equal(trackingInterval(rejected), false);
    const closed = await queryClient.fetchInfiniteQuery(orderList(userId, 'closed'));
    for (const id of [race.order.id, other.order.id])
      assert.ok(closed.pages[0].items.some((o) => o.id === id));
    console.log(
      'PASS student and shop: 5 stages, ETA 20, offline recovery, empty cache, dial URI, COD and rejection',
    );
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
