import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { create, AxiosError, CanceledError, type AxiosAdapter } from 'axios';
import { beginCheckout } from '../src/features/checkout/submit';
import { installAuth } from '../src/shared/api/auth';
import {
  anonymousId,
  endpoint,
  metrics,
  type Metric,
  type Sink,
} from '../src/shared/analytics/metrics';

const fixed = { traffic: 'test', build_version: '1.0.0' } as const;
const ok = {
  id: randomUUID(),
  status: 'PENDING',
  createdAt: new Date().toISOString(),
  phone: 'secret-phone',
};
function capture(adapter?: AxiosAdapter, send?: Sink) {
  const events: Metric[] = [];
  const client = create({ adapter });
  const tracker = metrics(
    fixed,
    send ??
      ((event) => {
        events.push(event);
      }),
    () => anonymousId(randomUUID()),
  );
  const stop = tracker.observe(client);
  return {
    events,
    stop,
    client,
    tracker,
    begin: (id?: string) => beginCheckout(id, client, tracker),
  };
}
const accepted: AxiosAdapter = async (config) => ({
  config,
  data: ok,
  headers: {},
  status: 201,
  statusText: 'Created',
});

test('success, abandonment and a dropped HTTP connection: 1 of 3 checkouts, 1 of 2 calls failed', async (t) => {
  const server = createServer((req, res) => {
    if (req.headers['x-drop']) {
      req.socket.destroy();
      return;
    }
    res.writeHead(201, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(ok));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
  });
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const { events, client, begin } = capture();
  client.defaults.baseURL = 'http://127.0.0.1:' + addr.port;
  const placed = begin();
  const response = await placed.submit<typeof ok>({ note: 'secret-note' });
  assert.equal(response.data.id, ok.id);
  begin();
  const lost = begin();
  await assert.rejects(lost.submit({}, { headers: { 'x-drop': '1' } }));
  assert.deepEqual(
    events.map((e) => (e.name === 'api_call' ? e.outcome : e.name)),
    ['checkout_started', 'ok', 'order_created', 'checkout_started', 'checkout_started', 'offline'],
  );
  assert.equal(
    new Set(events.flatMap((e) => (e.name === 'checkout_started' ? [e.attempt_id] : []))).size,
    3,
  );
  assert.ok(events.some((e) => e.name === 'order_created' && e.attempt_id === placed.reference));
  assert.ok(events.every((e) => e.traffic === 'test' && e.build_version === '1.0.0'));
  assert.ok(!JSON.stringify(events).includes('secret'));
});

test('concurrent retry and replay use one anonymous attempt independently of HTTP keys', async () => {
  const { events, begin } = capture(accepted);
  const checkout = begin();
  const key = randomUUID();
  const config = { headers: { 'Idempotency-Key': key, Authorization: 'Bearer SECRET' } };
  await Promise.all([checkout.submit({}, config), checkout.submit({}, config)]);
  await begin(checkout.reference).submit({}, config);
  assert.deepEqual(events.map((e) => e.name).sort(), [
    'api_call',
    'api_call',
    'api_call',
    'checkout_started',
    'order_created',
  ]);
  assert.match(checkout.reference!, /^cb_[0-9a-f]{32}$/);
  for (const e of events) if (e.name !== 'api_call') assert.equal(e.attempt_id, checkout.reference);
  const json = JSON.stringify(events);
  for (const s of [ok.id, key, ok.phone, 'SECRET']) assert.ok(!json.includes(s));
});

test('lost response, restored reference and retry keep one checkout without counting failed writes', async () => {
  let first = true;
  const { begin, events } = capture(async (config) => {
    if (first) {
      first = false;
      throw new AxiosError('timeout', 'ECONNABORTED', config);
    }
    return accepted(config);
  });
  const original = begin();
  await assert.rejects(original.submit({}));
  assert.equal(events.length, 2);
  const resumed = begin(original.reference);
  await resumed.submit({});
  assert.equal(resumed.reference, original.reference);
  assert.deepEqual(
    events.map((e) => (e.name === 'api_call' ? e.outcome : e.name)),
    ['checkout_started', 'timeout', 'ok', 'order_created'],
  );
});

test('invalid receipts, arbitrary references or wrong status never confirm success', () => {
  const { tracker, events } = capture();
  const flow = tracker.checkout();
  for (const body of [
    null,
    { id: ok.id },
    { ...ok, id: '' },
    { ...ok, status: 'unknown' },
    { ...ok, createdAt: 'bad' },
  ])
    flow.confirm(201, body);
  for (const code of [200, 202, 400, 409, 500]) flow.confirm(code, ok);
  tracker.checkout('phone-or-order-id').confirm(201, ok);
  assert.deepEqual(
    events.map((e) => e.name),
    ['checkout_started'],
  );
});

test('endpoint grouping never passes IDs, query strings, URL origins or dynamic text', () => {
  for (const [url, group] of [
    ['/auth/login', 'account'],
    ['/me', 'account'],
    ['/pickup-points', 'discovery'],
    ['/restaurants/private/dishes?q=private', 'discovery'],
    ['https://private.test/api/v1/orders?phone=private', 'orders'],
    ['/orders/preview', 'orders'],
    ['/orders/private', 'order_detail'],
    ['/orders/private/payment/report', 'payment'],
    ['/shops/me/orders/private/payment/confirm', 'payment'],
    ['/shops/me/orders/private', 'shop_orders'],
    ['/shops/me/dishes', 'shop'],
    ['/devices/private', 'notifications'],
    ['/notifications/private', 'notifications'],
    ['/private/secret', 'other'],
  ])
    assert.equal(endpoint(url), group);
});

test('classifies errors once, keeps original errors, no personal request fields or error details', async () => {
  for (const [status, expected] of [
    [401, 'auth'],
    [403, 'auth'],
    [409, 'request'],
    [500, 'server'],
  ] as const) {
    let original: unknown;
    const { client, events } = capture(async (config) => {
      original = new AxiosError('SECRET', 'ERR_BAD_RESPONSE', config, undefined, {
        config,
        status,
        statusText: 'SECRET',
        headers: {},
        data: { code: 'SECRET', message: 'SECRET' },
      });
      throw original;
    });
    await assert.rejects(
      client.post(
        '/orders/SECRET?phone=SECRET',
        { note: 'SECRET' },
        { headers: { Authorization: 'SECRET' } },
      ),
      (e) => e === original,
    );
    assert.deepEqual(events, [
      { ...fixed, name: 'api_call', endpoint: 'order_detail', outcome: expected },
    ]);
  }
});

test('cancelled requests are tagged separately and the interceptor can be removed', async () => {
  const { client, events, stop } = capture(async (config) => {
    throw new CanceledError('private', config);
  });
  await assert.rejects(client.get('/orders'));
  stop();
  await assert.rejects(client.get('/orders'));
  assert.deepEqual(events, [
    { ...fixed, name: 'api_call', endpoint: 'orders', outcome: 'canceled' },
  ]);
});

test('sync and async SDK errors never reject a successful checkout, nor does missing randomness', async () => {
  for (const sink of [
    () => {
      throw Error('sdk');
    },
    async () => {
      throw Error('sdk');
    },
  ]) {
    const { begin } = capture(accepted, sink);
    assert.equal((await begin().submit({})).status, 201);
  }
  const disabled = metrics(
    fixed,
    () => assert.fail(),
    () => {
      throw Error('rng');
    },
  );
  assert.equal(disabled.checkout().reference, undefined);
});

test('a request retried after a token refresh is counted once, by its final outcome', async () => {
  // Same order as shared/api/client.ts: installAuth first, then observe.
  async function run(refreshed: string | undefined, retryStatus = 200) {
    const events: Metric[] = [];
    const client = create({
      adapter: async (config) => {
        const status = config.headers.get('Authorization') === 'Bearer old' ? 401 : retryStatus;
        const response = { config, data: {}, headers: {}, status, statusText: '' };
        if (status >= 400)
          throw new AxiosError('private', String(status), config, undefined, response);
        return response;
      },
    });
    installAuth(client, () => ({
      accessToken: () => 'old',
      epoch: () => 1,
      refresh: async () => refreshed,
    }));
    metrics(
      fixed,
      (event) => void events.push(event),
      () => anonymousId(randomUUID()),
    ).observe(client);
    await client.get('/orders').catch(() => {});
    return events.map((event) => (event.name === 'api_call' ? event.outcome : event.name));
  }
  assert.deepEqual(await run('new'), ['ok']);
  assert.deepEqual(await run(undefined), ['auth']);
  assert.deepEqual(await run('new', 500), ['server']);
});
