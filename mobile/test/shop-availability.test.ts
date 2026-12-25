import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { MutationObserver } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { shopAvailabilityMutation } from '../src/features/shop-home/availability';
import { shopOrderKeys } from '../src/features/shop-orders/orderCache';
import { api, createQueryClient } from '../src/shared/api/client';
import { classifyError } from '../src/shared/api/errors';

const account = {
  scope: 'shop-scope',
  userId: '00000000-0000-4000-8000-000000000010',
  shopId: '00000000-0000-4000-8000-000000000011',
};
const key = shopOrderKeys.overview(account);
const overview = (isOpen: boolean) => ({
  restaurant: { id: account.shopId, isOpen },
  completedToday: 4,
});

function setup(t: TestContext, respond: (request: InternalAxiosRequestConfig) => unknown) {
  const { baseURL, adapter } = api.defaults;
  api.defaults.baseURL = 'https://example.org/api/v1';
  api.defaults.adapter = async (config) => {
    assert.equal(config.method, 'patch');
    assert.equal(config.url, '/shops/me');
    const data = await respond(config);
    return { config, data, headers: {}, status: 200, statusText: 'OK' };
  };
  const client = createQueryClient();
  client.setQueryData(key, overview(true));
  t.after(() => {
    api.defaults.baseURL = baseURL;
    api.defaults.adapter = adapter;
    client.clear();
  });
  const mutation = new MutationObserver(client, shopAvailabilityMutation(client, account));
  return { client, mutation };
}

test('pausing and reopening follow the server and keep the completed count', async (t) => {
  const { client, mutation } = setup(t, (request) => ({
    id: account.shopId,
    ...JSON.parse(request.data),
  }));

  await mutation.mutate(false);
  assert.deepEqual(client.getQueryData(key), overview(false));
  await mutation.mutate(true);
  assert.deepEqual(client.getQueryData(key), overview(true));
});

test('a failed save keeps the last confirmed state and asks for a fresh read', async (t) => {
  const { client, mutation } = setup(t, () => {
    throw new AxiosError('offline', 'ERR_NETWORK');
  });

  await assert.rejects(mutation.mutate(false), /offline/);
  assert.deepEqual(client.getQueryData(key), overview(true));
  assert.equal(client.getQueryState(key)?.isInvalidated, true);
});

test('a reply for another shop or another state is not shown as saved', async (t) => {
  const replies = [
    { id: account.userId, isOpen: false },
    { id: account.shopId, isOpen: true },
  ];
  const { client, mutation } = setup(t, () => replies.shift());

  for (let i = 0; i < 2; i++) {
    await assert.rejects(
      mutation.mutate(false),
      (error: unknown) => classifyError(error).kind === 'contract',
    );
    assert.deepEqual(client.getQueryData(key), overview(true));
  }
});
