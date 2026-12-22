import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const shopDishes = 'shops/me/dishes';

/** Chạy trên API thử đã seed. Runner có thể mở lại backend trên cùng DB. */
export async function verifyShopMenu({
  apiUrl,
  shopAToken,
  shopBToken,
  studentToken,
  restaurantAId,
  restartBackend,
}) {
  const base = new URL(apiUrl);
  assert.ok(
    base.protocol === 'http:' &&
      ['127.0.0.1', 'localhost'].includes(base.hostname) &&
      base.pathname === '/api/v1/' &&
      !base.username &&
      !base.password &&
      !base.search &&
      !base.hash,
    'Use an isolated local API at /api/v1/',
  );
  assert.ok(
    shopAToken && shopBToken && studentToken && restaurantAId,
    'Provide two shop sessions, one student session and restaurant A ID',
  );

  function request(path, token, patch) {
    return fetch(new URL(path, base), {
      method: patch ? 'PATCH' : 'GET',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(patch ? { 'Content-Type': 'application/json' } : {}),
      },
      body: patch ? JSON.stringify(patch) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
  }

  async function menu(path, token) {
    const response = await request(path, token);
    assert.equal(response.status, 200, `Cannot load ${path}`);
    const items = await response.json();
    assert.ok(Array.isArray(items), `Expected a list from ${path}`);
    return items;
  }

  const dishPath = (dishId) => `${shopDishes}/${encodeURIComponent(dishId)}`;
  const menuA = await menu(shopDishes, shopAToken);
  const menuB = await menu(shopDishes, shopBToken);
  const dishA = menuA.find((item) => !item.isHidden);
  const dishB = menuB[0];
  assert.ok(dishA && dishB, 'Seed a visible dish for shop A and at least one dish for shop B');
  assert.ok(!menuA.some((item) => item.id === dishB.id), 'Shop A can see a dish of shop B');
  assert.ok(!menuB.some((item) => item.id === dishA.id), 'Shop B can see a dish of shop A');
  assert.equal(typeof dishA.isAvailable, 'boolean');
  assert.equal(typeof dishB.isAvailable, 'boolean');

  const foreignPatch = await request(dishPath(dishB.id), shopAToken, {
    isAvailable: !dishB.isAvailable,
  });
  assert.ok(
    [403, 404].includes(foreignPatch.status),
    'Shop A must be denied when changing a dish of shop B',
  );
  assert.deepEqual(await menu(shopDishes, shopBToken), menuB, 'Rejected write changed shop B');

  const studentPatch = await request(dishPath(dishA.id), studentToken, {
    isAvailable: !dishA.isAvailable,
  });
  assert.equal(studentPatch.status, 403, 'A student must not modify the shop menu');
  const anonymous = await request(shopDishes);
  assert.equal(anonymous.status, 401, 'The shop menu requires a session');
  assert.deepEqual(await menu(shopDishes, shopAToken), menuA, 'Rejected write changed shop A');

  const studentMenu = `restaurants/${encodeURIComponent(restaurantAId)}/dishes`;
  async function setAvailability(isAvailable) {
    const response = await request(dishPath(dishA.id), shopAToken, { isAvailable });
    assert.equal(response.status, 200, 'The owner must be able to change availability');
    const saved = await response.json();
    assert.equal(saved.id, dishA.id);
    assert.equal(saved.isAvailable, isAvailable);
  }

  async function assertAvailability(isAvailable) {
    for (const [path, token] of [
      [shopDishes, shopAToken],
      [studentMenu, studentToken],
    ]) {
      const updated = (await menu(path, token)).find((item) => item.id === dishA.id);
      assert.ok(updated, 'The dish must remain listed even when sold out');
      assert.equal(updated.isAvailable, isAvailable, `Stale availability at ${path}`);
    }
  }

  try {
    for (const isAvailable of [false, true]) {
      await setAvailability(isAvailable);
      await assertAvailability(isAvailable);
      if (restartBackend) {
        await restartBackend();
        await assertAvailability(isAvailable);
      }
    }
    assert.deepEqual(await menu(shopDishes, shopBToken), menuB, 'Toggling shop A changed shop B');
  } finally {
    await setAvailability(dishA.isAvailable);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await verifyShopMenu({
    apiUrl: process.env.SHOP_MENU_TEST_API_URL,
    shopAToken: process.env.SHOP_MENU_TEST_SHOP_A_TOKEN,
    shopBToken: process.env.SHOP_MENU_TEST_SHOP_B_TOKEN,
    studentToken: process.env.SHOP_MENU_TEST_STUDENT_TOKEN,
    restaurantAId: process.env.SHOP_MENU_TEST_RESTAURANT_A_ID,
  });
  console.log('PASS shop menu isolation, permissions and both availability changes over HTTP');
}
