import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { parse } from 'yaml';
import {
  cancelOrder,
  isTransitionConflict,
  orderDetail,
  orderList,
  trackingInterval,
} from '../src/features/orders/api';
import { orderSchema, type Order } from '../src/features/orders/model';
import { arrivalEstimate, dialUrl, timeline } from '../src/features/orders/tracking';
import { api, configureAuth, queryClient } from '../src/shared/api/client';

const { examples } = parse(readFileSync('../docs/api/openapi.yaml', 'utf8')).components;
function fixture(status: Order['status']) {
  return orderSchema.parse(examples['COD_' + status].value);
}
const userId = 'A';
configureAuth({
  accessToken: () => 'test-only',
  epoch: () => 0,
  refresh: () => Promise.resolve(undefined),
});
const pending = fixture('PENDING');
const detail = orderDetail(userId, pending.id);
const originalUrl = api.defaults.baseURL;
const originalAdapter = api.defaults.adapter;
function response(config: InternalAxiosRequestConfig, data: unknown, status = 200) {
  return { config, data, status, statusText: '', headers: {} };
}
beforeEach(() => {
  api.defaults.baseURL = 'http://127.0.0.1:3022/api/v1';
  queryClient.setQueryData(detail.queryKey, pending);
});
afterEach(() => {
  api.defaults.baseURL = originalUrl;
  api.defaults.adapter = originalAdapter;
  queryClient.clear();
});

test('five milestones use server history and ETA. Only ARRIVED can dial', () => {
  const preparing = fixture('PREPARING');
  assert.equal(Date.parse(preparing.etaAt!) - Date.parse(preparing.history[1].at), 20 * 60 * 1000);
  const rows = timeline(preparing);
  assert.deepEqual(
    rows.map((r) => r.status),
    ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED'],
  );
  assert.deepEqual(
    rows.map((r) => r.at),
    [pending.createdAt, preparing.history[1].at, undefined, undefined, undefined],
  );
  assert.equal(rows.find((r) => r.current)?.status, 'PREPARING');
  const arrived = fixture('ARRIVED');
  assert.equal(dialUrl(arrived), 'tel:' + arrived.shopPhone);
  assert.equal(dialUrl({ ...arrived, shopPhone: 'invalid' }), null);
  assert.equal(dialUrl(preparing), null);
  assert.equal(trackingInterval(arrived), 10000);
  assert.equal(trackingInterval(fixture('COMPLETED')), false);
  for (const status of ['REJECTED', 'CANCELLED'] as const) {
    const order = fixture(status);
    assert.deepEqual(
      timeline(order).map((r) => r.status),
      ['PENDING', status],
    );
    assert.equal(trackingInterval(order), false);
  }
});

test('pending COD and QR show the same provisional gate ETA fixed to creation time', () => {
  const now = Date.parse('2026-12-25T14:20:00.000Z');
  for (const paymentMethod of ['COD', 'QR'] as const) {
    const order = {
      ...pending,
      paymentMethod,
      createdAt: '2026-12-25T21:08:00.000+07:00',
    };
    const expected = {
      at: '2026-12-25T14:38:00.000Z',
      provisional: true,
      overdue: false,
    };
    assert.deepEqual(arrivalEstimate(order, now), expected);
    assert.deepEqual(arrivalEstimate(order, now + 5 * 60 * 1000), expected);
  }
});

test('pending ETA crosses local midnight without changing the 30-minute interval', () => {
  assert.deepEqual(
    arrivalEstimate(
      { ...pending, createdAt: '2026-12-25T23:50:00.000+07:00' },
      Date.parse('2026-12-25T23:55:00.000+07:00'),
    ),
    { at: '2026-12-25T17:20:00.000Z', provisional: true, overdue: false },
  );
});

test('shop acceptance replaces the provisional ETA for COD and QR, including delivery', () => {
  for (const paymentMethod of ['COD', 'QR'] as const) {
    for (const status of ['PREPARING', 'DELIVERING'] as const) {
      for (const at of [
        '2026-12-25T14:35:00.000Z',
        '2026-12-25T14:40:00.000Z',
        '2026-12-25T14:50:00.000Z',
      ]) {
        assert.deepEqual(
          arrivalEstimate(
            {
              ...fixture(status),
              paymentMethod,
              createdAt: '2026-12-25T14:08:00.000Z',
              etaAt: at,
            },
            Date.parse('2026-12-25T14:20:00.000Z'),
          ),
          { at, provisional: false, overdue: false },
        );
      }
    }
  }
});

test('expired estimates are flagged at the deadline and never moved forward on refresh', () => {
  const deadline = Date.parse('2026-12-25T14:38:00.000Z');
  for (const status of ['PENDING', 'PREPARING', 'DELIVERING'] as const) {
    const order = {
      ...fixture(status),
      createdAt: '2026-12-25T14:08:00.000Z',
      etaAt: status === 'PENDING' ? undefined : '2026-12-25T14:38:00.000Z',
    };
    assert.equal(arrivalEstimate(order, deadline - 1)?.overdue, false);
    for (const now of [deadline, deadline + 60 * 60 * 1000]) {
      assert.deepEqual(arrivalEstimate(order, now), {
        at: '2026-12-25T14:38:00.000Z',
        provisional: status === 'PENDING',
        overdue: true,
      });
    }
  }
});

test('arrival and closed orders do not keep advertising a future gate ETA', () => {
  for (const status of ['ARRIVED', 'COMPLETED', 'CANCELLED', 'REJECTED'] as const) {
    assert.equal(
      arrivalEstimate({
        ...fixture(status),
        etaAt: '2026-12-25T14:38:00.000Z',
      }),
      null,
    );
  }
});

test('cancel only PENDING, send one authenticated PATCH and invalidate active and closed lists', async () => {
  let calls = 0;
  api.defaults.adapter = async (config) => {
    calls++;
    assert.equal(config.method, 'patch');
    assert.equal(config.url, '/orders/' + pending.id);
    assert.equal(config.headers.Authorization, 'Bearer test-only');
    assert.deepEqual(JSON.parse(config.data), { status: 'CANCELLED' });
    return response(config, fixture('CANCELLED'));
  };
  const keys = (['active', 'closed'] as const).map((group) => orderList(userId, group).queryKey);
  for (const key of keys) queryClient.setQueryData(key, { pages: [], pageParams: [] });
  await cancelOrder(userId, pending.id);
  assert.equal(queryClient.getQueryData(detail.queryKey)?.status, 'CANCELLED');
  for (const key of keys) assert.equal(queryClient.getQueryState(key)?.isInvalidated, true);
  await assert.rejects(cancelOrder(userId, pending.id));
  assert.equal(calls, 1);
});

test('409 invalidates the detail, refreshing shows shop acceptance and a late GET cannot roll it back', async () => {
  const methods: string[] = [];
  api.defaults.adapter = async (config) => {
    methods.push(config.method!);
    if (config.method === 'patch') {
      const conflict = response(
        config,
        { code: 'INVALID_TRANSITION', currentStatus: 'PREPARING' },
        409,
      );
      throw new AxiosError('conflict', 'ERR_BAD_REQUEST', config, undefined, conflict);
    }
    return response(config, methods.length === 2 ? fixture('PREPARING') : pending);
  };
  await assert.rejects(cancelOrder(userId, pending.id), isTransitionConflict);
  assert.equal(queryClient.getQueryData(detail.queryKey)?.status, 'PENDING');
  assert.equal(queryClient.getQueryState(detail.queryKey)?.isInvalidated, true);
  assert.equal((await queryClient.fetchQuery(detail)).status, 'PREPARING');
  assert.equal((await queryClient.fetchQuery(detail)).status, 'PREPARING');
  assert.deepEqual(methods, ['patch', 'get', 'get']);
});

test('failed reads preserve the last successful order. No PATCH is replayed after a timeout', async () => {
  let attempts = 0;
  api.defaults.adapter = async () => {
    attempts++;
    throw new AxiosError('timeout', 'ETIMEDOUT');
  };
  await assert.rejects(cancelOrder(userId, pending.id));
  assert.equal(attempts, 1);
  await assert.rejects(queryClient.fetchQuery({ ...detail, retry: false }));
  assert.equal(queryClient.getQueryData(detail.queryKey)?.status, 'PENDING');
});

test('switching accounts during a cancellation cannot reinsert the previous order', async () => {
  api.defaults.adapter = async (config) => {
    // The same two calls as clearPrivateData in features/auth/session.ts.
    void queryClient.cancelQueries();
    queryClient.removeQueries();
    return response(config, fixture('CANCELLED'));
  };
  await cancelOrder(userId, pending.id);
  assert.equal(queryClient.getQueryData(detail.queryKey), undefined);
});

test('a pending read started before cancellation cannot bring the order back', async () => {
  let finish!: () => void;
  const late = new Promise<void>((resolve) => {
    finish = resolve;
  });
  api.defaults.adapter = async (config) => {
    if (config.method === 'patch') return response(config, fixture('CANCELLED'));
    await late;
    return response(config, pending);
  };
  const read = assert.rejects(queryClient.fetchQuery(detail));
  await cancelOrder(userId, pending.id);
  finish();
  await read;
  const final = queryClient.getQueryState(detail.queryKey);
  assert.equal(final?.data?.status, 'CANCELLED');
  assert.equal(final?.fetchStatus, 'idle');
  assert.equal(final?.status, 'success');
});

test('tracking stops on a missing order but allows recovery from a temporary outage', async () => {
  let status = 503;
  api.defaults.adapter = async (config) => {
    throw new AxiosError(
      'request failed',
      undefined,
      config,
      undefined,
      response(config, {}, status),
    );
  };
  for (status of [503, 404]) {
    await assert.rejects(queryClient.fetchQuery({ ...detail, retry: false }));
    const state = queryClient.getQueryState(detail.queryKey);
    assert.equal(trackingInterval(state?.data, state?.error), status === 503 ? 10000 : false);
  }
});

test('a successful response for another order cannot cancel or replace this one', async () => {
  api.defaults.adapter = async (config) =>
    response(config, { ...fixture('CANCELLED'), id: '00000000-0000-4000-8000-000000000099' });
  await assert.rejects(cancelOrder(userId, pending.id), /Unexpected cancellation response/);
  assert.equal(queryClient.getQueryData(detail.queryKey)?.status, 'PENDING');
  assert.equal(queryClient.getQueryState(detail.queryKey)?.isInvalidated, true);
});
