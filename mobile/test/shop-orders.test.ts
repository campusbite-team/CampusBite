import assert from 'node:assert/strict';
import test from 'node:test';
import type { InfiniteData } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import {
  advanceShopOrder,
  getOrderAccount,
  getShopOrder,
  getShopOrders,
  getShopOverview,
} from '../src/features/shop-orders/api/orders';
import {
  canApplyOrderAction,
  flattenOrders,
  nextDeliveryStatus,
  orderAction,
  type OrderPage,
  type ShopOrder,
} from '../src/features/shop-orders/model';
import { applyOrderToCache, shopOrderKeys } from '../src/features/shop-orders/orderCache';
import { api, createQueryClient } from '../src/shared/api/client';
import { classifyError } from '../src/shared/api/errors';

const account = {
  scope: 'shop-scope',
  userId: '00000000-0000-4000-8000-000000000010',
  shopId: '00000000-0000-4000-8000-000000000011',
};
const createdAt = '2026-12-10T04:00:00Z';
const pending: ShopOrder = {
  id: '00000000-0000-4000-8000-000000000001',
  code: 'CB0001',
  restaurantId: account.shopId,
  restaurantName: 'Quán thử',
  shopPhone: '0000000001',
  customer: { name: 'Sinh viên thử', phone: '0000000000' },
  pickupPoint: { id: '00000000-0000-4000-8000-000000000002', name: 'Cổng B2' },
  items: [
    {
      dishId: '00000000-0000-4000-8000-000000000003',
      name: 'Bún bò',
      unitPrice: 30000,
      quantity: 2,
      note: 'Không hành',
    },
  ],
  note: 'Gọi khi đến',
  subtotal: 60000,
  deliveryFee: 5000,
  total: 65000,
  paymentMethod: 'COD',
  paymentStatus: 'UNPAID',
  status: 'PENDING',
  createdAt,
  history: [{ status: 'PENDING', at: createdAt }],
  version: 1,
  updatedAt: createdAt,
};
const preparing: ShopOrder = {
  ...pending,
  status: 'PREPARING',
  etaAt: '2026-12-10T04:21:00Z',
  version: 2,
  updatedAt: '2026-12-10T04:01:00Z',
  history: [...pending.history, { status: 'PREPARING', at: '2026-12-10T04:01:00Z' }],
};

test('accept and reject require a supported choice and only send fields for that action', () => {
  for (const etaMinutes of [15, 20, 30]) {
    assert.equal(orderAction.safeParse({ status: 'PREPARING', etaMinutes }).success, true);
  }
  for (const reason of ['Hết món', 'Quá tải', 'Đóng cửa']) {
    assert.equal(orderAction.safeParse({ status: 'REJECTED', reason }).success, true);
  }
  assert.equal(orderAction.safeParse({ status: 'PREPARING' }).success, false);
  assert.equal(orderAction.safeParse({ status: 'PREPARING', etaMinutes: 10 }).success, false);
  assert.equal(orderAction.safeParse({ status: 'REJECTED' }).success, false);
  assert.equal(orderAction.safeParse({ status: 'REJECTED', reason: 'Khác' }).success, false);
  assert.equal(
    orderAction.safeParse({ status: 'REJECTED', reason: 'Hết món', etaMinutes: 20 }).success,
    false,
  );
});

test('delivery only allows the next hop, and QR must be paid before completion', () => {
  const delivering: ShopOrder = { ...preparing, status: 'DELIVERING' };
  const arrived: ShopOrder = { ...preparing, status: 'ARRIVED' };
  assert.equal(nextDeliveryStatus(preparing), 'DELIVERING');
  assert.equal(nextDeliveryStatus(delivering), 'ARRIVED');
  assert.equal(nextDeliveryStatus(arrived), 'COMPLETED');
  assert.equal(canApplyOrderAction(preparing, { status: 'ARRIVED' }), false);
  assert.equal(canApplyOrderAction(delivering, { status: 'COMPLETED' }), false);
  assert.equal(canApplyOrderAction(arrived, { status: 'COMPLETED' }), true);
  for (const status of ['PENDING', 'COMPLETED', 'REJECTED', 'CANCELLED'] as const) {
    assert.equal(nextDeliveryStatus({ ...arrived, status }), undefined);
  }
  for (const paymentStatus of ['UNPAID', 'REPORTED', 'PAID'] as const) {
    const qr = { ...arrived, paymentMethod: 'QR', paymentStatus } as const;
    assert.equal(canApplyOrderAction(qr, { status: 'COMPLETED' }), paymentStatus === 'PAID');
  }
  for (const status of ['DELIVERING', 'ARRIVED', 'COMPLETED'] as const) {
    assert.deepEqual(orderAction.parse({ status }), { status });
    assert.equal(orderAction.safeParse({ status, etaMinutes: 20 }).success, false);
  }
});

test('cursor pages stay newest first and late rows cannot replace a higher version', () => {
  const sameTime = { ...pending, id: '00000000-0000-4000-8000-000000000004' };
  const latest = {
    ...pending,
    id: '00000000-0000-4000-8000-000000000005',
    createdAt: '2026-12-10T05:00:00+00:00',
  };
  const result = flattenOrders([
    { items: [sameTime, preparing], nextCursor: 'next' },
    { items: [pending, latest], nextCursor: null },
  ]);
  assert.deepEqual(result, [latest, preparing, sameTime]);
});

test('a confirmed transition updates matching caches and leaves other sessions untouched', () => {
  const client = createQueryClient();
  const otherSession = { ...account, scope: 'other-scope' };
  const initial = { pages: [{ items: [pending], nextCursor: null }], pageParams: [null] };
  const pendingKey = shopOrderKeys.list(account, 'PENDING');
  const allKey = shopOrderKeys.list(account, 'all');
  const otherKey = shopOrderKeys.list(otherSession, 'PENDING');
  client.setQueryData(pendingKey, initial);
  client.setQueryData(allKey, initial);
  client.setQueryData(otherKey, initial);

  applyOrderToCache(client, account, preparing);
  applyOrderToCache(client, account, pending);

  assert.deepEqual(client.getQueryData<InfiniteData<OrderPage>>(pendingKey)?.pages[0].items, []);
  assert.deepEqual(client.getQueryData<InfiniteData<OrderPage>>(allKey)?.pages[0].items, [
    preparing,
  ]);
  assert.deepEqual(client.getQueryData(otherKey), initial);
  assert.deepEqual(client.getQueryData(shopOrderKeys.detail(account, pending.id)), preparing);
  assert.equal(client.getQueryData(shopOrderKeys.detail(otherSession, pending.id)), undefined);
  client.clear();
});

test('shop requests follow the contract, reject other shops and preserve conflict codes', async (t) => {
  const previous = { adapter: api.defaults.adapter, baseURL: api.defaults.baseURL };
  t.after(() => Object.assign(api.defaults, previous));
  api.defaults.baseURL = 'https://fixture.invalid/api/v1';
  const path = '/shops/me/orders';
  const requests: string[] = [];
  const actions: unknown[] = [];
  let foreignOrder = false;
  api.defaults.adapter = async (config) => {
    const endpoint = `${config.method} ${config.url}`;
    requests.push(endpoint);
    const response = { status: 200, statusText: 'OK', headers: {}, config };
    if (endpoint === 'get /me') {
      return { ...response, data: { id: account.userId, role: 'SHOP', shopId: account.shopId } };
    }
    if (endpoint === `get ${path}`) {
      assert.deepEqual(config.params, { status: 'PENDING', cursor: 'next', limit: 20 });
      return { ...response, data: { items: [pending], nextCursor: null } };
    }
    assert.equal(config.url, `${path}/${pending.id}`);
    if (config.method === 'get') {
      return {
        ...response,
        data: foreignOrder ? { ...pending, restaurantId: pending.id } : pending,
      };
    }
    actions.push(JSON.parse(config.data));
    if (actions.length === 1) return { ...response, data: preparing };
    throw new AxiosError('conflict', undefined, config, undefined, {
      ...response,
      status: 409,
      data: { code: 'INVALID_TRANSITION', message: 'Đã hủy' },
    });
  };

  assert.deepEqual(await getOrderAccount(), {
    id: account.userId,
    role: 'SHOP',
    shopId: account.shopId,
  });
  assert.deepEqual(await getShopOrders(account.shopId, 'PENDING', 'next'), {
    items: [pending],
    nextCursor: null,
  });
  assert.deepEqual(await getShopOrder(account.shopId, pending.id), pending);
  assert.deepEqual(
    await advanceShopOrder(account.shopId, pending.id, { status: 'PREPARING', etaMinutes: 20 }),
    preparing,
  );
  await assert.rejects(
    advanceShopOrder(account.shopId, pending.id, { status: 'REJECTED', reason: 'Hết món' }),
    (error: unknown) => classifyError(error).code === 'INVALID_TRANSITION',
  );
  assert.deepEqual(actions, [
    { status: 'PREPARING', etaMinutes: 20 },
    { status: 'REJECTED', reason: 'Hết món' },
  ]);
  foreignOrder = true;
  await assert.rejects(
    getShopOrder(account.shopId, pending.id),
    (error: unknown) => classifyError(error).kind === 'contract',
  );
  assert.equal(requests.length, 6);
});

test('completion waits for a paid receipt and the count comes from the correct shop profile', async (t) => {
  const previous = { adapter: api.defaults.adapter, baseURL: api.defaults.baseURL };
  t.after(() => Object.assign(api.defaults, previous));
  api.defaults.baseURL = 'https://fixture.invalid/api/v1';
  let paid = false;
  let profile = { restaurant: { id: account.shopId, isOpen: true }, completedToday: 0 };
  const completed: ShopOrder = {
    ...preparing,
    status: 'COMPLETED',
    paymentStatus: 'PAID',
    version: 5,
    history: [
      ...preparing.history,
      { status: 'DELIVERING', at: '2026-12-10T04:14:00Z' },
      { status: 'ARRIVED', at: '2026-12-10T04:19:00Z' },
      { status: 'COMPLETED', at: '2026-12-10T04:21:00Z' },
    ],
    updatedAt: '2026-12-10T04:21:00Z',
  };
  api.defaults.adapter = async (config) => {
    const response = { status: 200, statusText: 'OK', headers: {}, config };
    if (config.method === 'get') {
      assert.equal(config.url, '/shops/me');
      return { ...response, data: profile };
    }
    assert.equal(config.method, 'patch');
    assert.equal(config.url, `/shops/me/orders/${pending.id}`);
    assert.deepEqual(JSON.parse(config.data), { status: 'COMPLETED' });
    return { ...response, data: paid ? completed : { ...completed, paymentStatus: 'UNPAID' } };
  };

  const finish = () => advanceShopOrder(account.shopId, pending.id, { status: 'COMPLETED' });
  assert.equal((await getShopOverview(account.shopId)).completedToday, 0);
  await assert.rejects(finish(), (error: unknown) => classifyError(error).kind === 'contract');
  paid = true;
  assert.deepEqual(await finish(), completed);
  profile = { ...profile, completedToday: 4 };
  assert.equal((await getShopOverview(account.shopId)).completedToday, 4);
  profile = { ...profile, completedToday: -1 };
  await assert.rejects(getShopOverview(account.shopId));
  profile = { restaurant: { id: pending.id, isOpen: true }, completedToday: 4 };
  await assert.rejects(getShopOverview(account.shopId));
});
