import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';
import { parsePush, reference, type Actor, type Push } from '../src/features/notifications/api';
import { delivery, type Alert } from '../src/features/notifications/delivery';
import { deviceSync, type Device, type Permission } from '../src/features/notifications/device';
import { orderSchema } from '../src/features/orders/model';
import { queryClient } from '../src/shared/api/client';

const a: Actor = { id: randomUUID(), role: 'STUDENT', epoch: 1 };
const b: Actor = { id: randomUUID(), role: 'STUDENT', epoch: 2 };
const shop: Actor = { id: randomUUID(), role: 'SHOP', epoch: 3 };
const order = orderSchema.parse(
  parse(readFileSync('../docs/api/openapi.yaml', 'utf8')).components.examples.QR_ARRIVED.value,
);
const push: Push = { eventId: randomUUID(), orderId: order.id, type: 'PREPARING' };

test('allow only supported events, role and UUIDs, ignore injected navigation', () => {
  for (const type of [
    'PREPARING',
    'DELIVERING',
    'ARRIVED',
    'REJECTED',
    'PAYMENT_CONFIRMED',
    'PAYMENT_REJECTED',
  ]) {
    const item = { ...push, type };
    assert.deepEqual(parsePush({ ...item, url: '/shop' }, a), item);
    assert.equal(parsePush(item, shop), null);
  }
  assert.equal(parsePush({ ...push, type: 'NEW_ORDER' }, shop)?.orderId, order.id);
  for (const invalid of [
    undefined,
    null,
    { ...push, eventId: 'x' },
    { ...push, orderId: '../orders' },
    { ...push, type: 'UNKNOWN' },
    { ...push, type: 'NEW_ORDER' },
  ])
    assert.equal(parsePush(invalid, a), null);
});

function scenario(actor: Actor | null = a, wait = async () => order) {
  const shown: Alert[] = [];
  const paths: string[] = [];
  const bridge = delivery(
    () => actor,
    (alert) => {
      if (alert) shown.push(alert);
    },
    (s, id) => paths.push(s.role + id),
    wait,
  );
  return {
    bridge,
    shown,
    paths,
    login: (next: Actor | null) => {
      actor = next;
    },
  };
}
test('foreground shows one current API status even for repeated older events', async () => {
  const { bridge, shown, paths } = scenario();
  await Promise.all([bridge.handle(push, 'receive'), bridge.handle(push, 'receive')]);
  assert.equal(shown.length, 1);
  assert.equal(shown[0].order?.status, 'ARRIVED');
  assert.deepEqual(paths, []);
  await bridge.handle(push, 'manual');
  assert.deepEqual(paths, ['STUDENT' + order.id]);
});
test('cold start waits for restored session and deduplicates listener and startup tap', async () => {
  const { bridge, paths, login } = scenario(null);
  await bridge.handle(push, 'tap');
  assert.deepEqual(paths, []);
  login(a);
  await Promise.all([bridge.ready(), bridge.handle(push, 'tap')]);
  assert.deepEqual(paths, ['STUDENT' + order.id]);
});
test('shop tap, late foreground delivery, and repeated taps open only one shop order', async () => {
  const { bridge, paths, shown } = scenario(shop);
  const event = { ...push, type: 'NEW_ORDER' };
  for (const mode of ['tap', 'receive', 'tap'] as const) await bridge.handle(event, mode);
  assert.deepEqual(paths, ['SHOP' + order.id]);
  assert.equal(shown.length, 0);
});
test('changing account while request runs cancels navigation and pending tap', async () => {
  const { bridge, paths, login, shown } = scenario();
  const work = bridge.handle(push, 'tap');
  login(b);
  await work;
  login(null);
  await bridge.handle(push, 'tap');
  bridge.reset();
  login(b);
  await bridge.ready();
  assert.deepEqual(paths, []);
  assert.deepEqual(shown, []);
});
test('renewing the token while a tap opens an order does not cancel it', async () => {
  const { bridge, paths, login } = scenario();
  const work = bridge.handle(push, 'tap');
  login({ ...a });
  await work;
  assert.deepEqual(paths, ['STUDENT' + order.id]);
});
test('offline tap offers manual retry without exposing cached data', async () => {
  let fail = true;
  const { bridge, paths, shown } = scenario(a, async () => {
    if (fail) throw Error('offline');
    return order;
  });
  await bridge.handle(push, 'tap');
  assert.equal(shown[0].order, null);
  assert.deepEqual(paths, []);
  fail = false;
  await bridge.handle(push, 'manual');
  assert.equal(paths.length, 1);
});
test('name an order by its code only when this account has it cached', () => {
  assert.match(reference(shop, order.id), /^ID …/);
  queryClient.setQueryData(['shop-order', shop.id, order.id], order);
  assert.equal(reference(shop, order.id), 'Đơn ' + order.code);
  assert.match(reference(a, order.id), /^ID …/);
  queryClient.clear();
});
function native(permission: Device['permission']): Device {
  return {
    permission,
    id: async () => a.id,
    token: async () => 'test',
    clear: async () => {},
    listen: () => () => {},
  };
}
test('ask only on explicit consent, no token request for denied or blocked permission', async () => {
  for (const state of ['denied', 'blocked'] as Permission[]) {
    const requests: boolean[] = [];
    const device = native(async (ask) => {
      requests.push(ask);
      return ask ? state : 'ask';
    });
    device.token = async () => {
      throw Error('must not read token');
    };
    const updates: string[] = [];
    const sync = deviceSync(device, async (_id, token) => {
      updates.push(token ?? 'removed');
    });
    const results: string[] = [];
    await sync(a, (v) => results.push(v));
    await sync(a, (v) => results.push(v), true);
    assert.deepEqual(requests, [false, true]);
    assert.deepEqual(updates, ['removed']);
    assert.equal(results.at(-1), state);
  }
});
test('rotate the token, clear shown notifications on account change and logout', async () => {
  const writes: string[] = [];
  const device = native(async () => 'granted');
  let token = 1;
  device.token = async () => String(token++);
  device.clear = async () => {
    writes.push('clear');
  };
  const sync = deviceSync(device, async (id, t) => {
    assert.equal(id, a.id);
    writes.push(t ?? 'removed');
  });
  for (const user of [a, a, b, null]) await sync(user, () => {});
  assert.deepEqual(writes, ['1', '2', 'clear', '3', 'clear']);
});
test('a delayed token from the previous account is never registered for the next user', async () => {
  let resolve!: () => void;
  const started = new Promise<void>((ok) => {
    resolve = ok;
  });
  const device = native(async () => 'granted');
  let reads = 0;
  device.token = async () => {
    resolve();
    return 'token-' + ++reads;
  };
  const writes: (string | undefined)[] = [];
  const sync = deviceSync(device, async (_id, t) => {
    writes.push(t);
  });
  const first = sync(a, () => {});
  await started;
  await Promise.all([first, sync(b, () => {})]);
  assert.deepEqual(writes, ['token-2']);
});
test('missing project and network failures leave registration retryable', async () => {
  const device = native(async () => 'granted');
  const states: string[] = [];
  const sync = deviceSync(device, async () => {
    throw Error('network');
  });
  device.token = async () => null;
  await sync(a, (s) => states.push(s));
  device.token = async () => 'token';
  await sync(a, (s) => states.push(s));
  assert.deepEqual(states, ['busy', 'unconfigured', 'busy', 'error']);
});
