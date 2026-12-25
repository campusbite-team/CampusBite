import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { isCancelledError, MutationObserver } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  dishAvailabilityMutation,
  dishFormMutation,
  getShopMenu,
} from '../src/features/shop-menu/api/shopMenu';
import { checkDish, parsePrice, type MenuDish } from '../src/features/shop-menu/model';
import { api, createQueryClient } from '../src/shared/api/client';

const queryKey = ['shop-menu', 'shop-fixture', 1] as const;
const dish: MenuDish = {
  id: '00000000-0000-4000-8000-000000000003',
  name: 'Bún bò',
  price: 55000,
  imageUrl: 'https://example.org/dish.webp',
  description: 'Phần tiêu chuẩn',
  isAvailable: true,
  isHidden: false,
};
const otherDish: MenuDish = {
  ...dish,
  id: '00000000-0000-4000-8000-000000000004',
  isHidden: true,
};

function mockMenuApi(t: TestContext, respond: (request: InternalAxiosRequestConfig) => unknown) {
  const { baseURL, adapter } = api.defaults;
  api.defaults.baseURL = 'https://example.org/api/v1';
  api.defaults.adapter = async (config) => ({
    config,
    data: await respond(config),
    headers: {},
    status: 200,
    statusText: 'OK',
  });

  const client = createQueryClient();
  t.after(() => {
    api.defaults.baseURL = baseURL;
    api.defaults.adapter = adapter;
    client.clear();
  });
  return client;
}

test('H08 loads the shop menu and retains both hidden and sold-out dishes', async (t) => {
  const items = [{ ...dish, isAvailable: false }, otherDish];
  mockMenuApi(t, (request) => {
    assert.equal(request.method, 'get');
    assert.equal(request.url, '/shops/me/dishes');
    return items;
  });

  assert.deepEqual(await getShopMenu(), items);
});

test('failed save keeps the last confirmed value, manual retry and turning on update it', async (t) => {
  const requests: boolean[] = [];
  const client = mockMenuApi(t, (request) => {
    assert.equal(request.method, 'patch');
    assert.equal(request.url, `/shops/me/dishes/${dish.id}`);
    const isAvailable = requests.length === 2;
    assert.deepEqual(JSON.parse(request.data), { isAvailable });
    requests.push(isAvailable);
    if (requests.length === 1) throw new AxiosError('offline', 'ERR_NETWORK');
    return { ...dish, isAvailable };
  });
  client.setQueryData(queryKey, [dish, otherDish]);
  const mutation = new MutationObserver(client, dishAvailabilityMutation(client, queryKey));

  const sellOut = { dishId: dish.id, isAvailable: false };
  await assert.rejects(mutation.mutate(sellOut), /offline/);
  assert.deepEqual(client.getQueryData(queryKey), [dish, otherDish]);
  assert.deepEqual(requests, [false]);

  await mutation.mutate(sellOut);
  assert.deepEqual(client.getQueryData(queryKey), [{ ...dish, isAvailable: false }, otherDish]);

  await mutation.mutate({ ...sellOut, isAvailable: true });
  assert.deepEqual(client.getQueryData(queryKey), [dish, otherDish]);
  assert.deepEqual(requests, [false, false, true]);
});

test('a menu read started during a save cannot overwrite the confirmed PATCH result', async (t) => {
  const patchStarted = Promise.withResolvers<void>();
  const patchResult = Promise.withResolvers<MenuDish>();
  const readStarted = Promise.withResolvers<AbortSignal>();
  const oldRead = Promise.withResolvers<MenuDish[]>();
  const client = mockMenuApi(t, (request) => {
    if (request.method === 'get') return oldRead.promise;
    patchStarted.resolve();
    return patchResult.promise;
  });
  client.setQueryData(queryKey, [dish]);
  const mutation = new MutationObserver(client, dishAvailabilityMutation(client, queryKey));
  const save = mutation.mutate({ dishId: dish.id, isAvailable: false });
  await patchStarted.promise;

  const read = client.fetchQuery({
    queryKey,
    queryFn: ({ signal }) => {
      readStarted.resolve(signal);
      return getShopMenu(signal);
    },
    staleTime: 0,
  });
  const completedRead = read.catch((error: unknown) => {
    if (!isCancelledError(error)) throw error;
  });
  const signal = await readStarted.promise;
  const saved = { ...dish, isAvailable: false };
  patchResult.resolve(saved);

  await Promise.all([save, completedRead]);
  assert.equal(signal.aborted, true);
  oldRead.resolve([dish]);
  assert.deepEqual(client.getQueryData(queryKey), [saved]);
});

test('dish form accepts common price formats and rejects missing or unlikely values', () => {
  for (const text of ['35000', '35.000', '35.000đ', ' 35,000 '])
    assert.equal(parsePrice(text), 35000);
  assert.deepEqual(checkDish({ name: ' Cơm gà ', price: '35.000', description: ' ' }), {
    errors: {},
    input: { name: 'Cơm gà', price: 35000, description: '' },
  });
  for (const price of ['', '35', 'abc', '-35000', '10000001'])
    assert.ok(checkDish({ name: 'Cơm gà', price, description: '' }).errors.price, price);
  assert.ok(checkDish({ name: ' ', price: '35000', description: '' }).errors.name);
});

test('adding posts a new dish, editing patches it, both update the open menu', async (t) => {
  const sent: string[] = [];
  const added = { ...otherDish, id: '00000000-0000-4000-8000-000000000005', name: 'Mì xào' };
  const client = mockMenuApi(t, (request) => {
    sent.push(`${request.method} ${request.url}`);
    return request.method === 'post' ? added : { ...dish, price: 57000 };
  });
  client.setQueryData(queryKey, [dish]);
  const save = new MutationObserver(client, dishFormMutation(client, queryKey));
  await save.mutate({ input: { name: 'Mì xào', price: 30000, description: '' } });
  await save.mutate({ dishId: dish.id, input: { price: 57000 } });
  assert.deepEqual(sent, ['post /shops/me/dishes', `patch /shops/me/dishes/${dish.id}`]);
  assert.deepEqual(client.getQueryData(queryKey), [{ ...dish, price: 57000 }, added]);
});
