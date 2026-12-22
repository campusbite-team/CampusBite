import { createHash, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

function check(ok, message) {
  if (!ok) throw new Error(message);
}

export async function checkHealth(origin, revision, ready = true) {
  const res = await fetch(origin + '/api/v1/health', {
    redirect: 'error',
    signal: AbortSignal.timeout(6000),
  });
  check(res.headers.get('x-campusbite-commit') === revision, 'Unexpected API commit');
  check(res.headers.get('cache-control') === 'no-store', 'Cacheable health response');
  const body = await res.json();
  if (ready) {
    check(res.status === 200 && isDeepStrictEqual(body, { status: 'ok' }), 'API not ready');
  } else {
    check(
      res.status === 503 &&
        isDeepStrictEqual(body, {
          code: 'NOT_READY',
          message: 'Dịch vụ tạm thời chưa sẵn sàng.',
        }),
      'Unhealthy API must return a sanitized 503 NOT_READY',
    );
  }
}

const steps = ['PENDING', 'PREPARING', 'DELIVERING', 'ARRIVED', 'COMPLETED'];
const digest = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex');

// The external probe and the ephemeral Docker job exercise the same HTTP-only flow.
export async function exerciseRelease(origin, revision, credentials, saved) {
  await checkHealth(origin, revision);
  if (saved) check(saved.origin === origin && saved.revision === revision, 'Target changed');
  const call = async (method, path, token, body, key) => {
    const res = await fetch(origin + '/api/v1' + path, {
      method,
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        ...(key && { 'Idempotency-Key': key }),
        ...(token && { Authorization: 'Bearer ' + token }),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    check(res.ok, method + ' ' + path.split('/')[1] + ' failed with HTTP ' + res.status);
    if (res.status !== 204) return res.json();
  };
  const sessions = [];
  async function login(account, role) {
    const password = credentials[account.toUpperCase() + '_PASSWORD'];
    check(password, 'Missing test account password');
    const { user, accessToken } = await call('POST', '/auth/login', null, {
      email: account + '@example.invalid',
      password,
    });
    check(user.role === role && accessToken, 'Incorrect test identity');
    sessions.push(accessToken);
    return accessToken;
  }

  try {
    const student = await login('student1', 'STUDENT');
    const shop = await login('shop1', 'SHOP');
    const { restaurant } = await call('GET', '/shops/me', shop);
    const menuPath = '/restaurants/' + restaurant.id + '/dishes';
    let orderId = saved?.orderId;
    let snapshot = saved;
    if (!saved) {
      const dishes = await call('GET', menuPath, student);
      const dish = dishes.find((d) => d.isAvailable);
      const [pickup] = await call('GET', '/pickup-points', student);
      check(restaurant.isOpen && dish && pickup, 'Missing demo fixtures');
      const cart = {
        restaurantId: restaurant.id,
        pickupPointId: pickup.id,
        paymentMethod: 'COD',
        items: [{ dishId: dish.id, quantity: 1 }],
      };
      const quote = await call('POST', '/orders/preview', student, cart);
      let order = await call(
        'POST',
        '/orders',
        student,
        { ...cart, expectedTotal: quote.total },
        randomUUID(),
      );
      orderId = order.id;
      check(order.status === steps[0] && order.total === quote.total, 'Invalid checkout');
      for (const status of steps.slice(1)) {
        order = await call(
          'PATCH',
          '/shops/me/orders/' + orderId,
          shop,
          status === 'PREPARING' ? { status, etaMinutes: 20 } : { status },
        );
        check(order.status === status, 'Invalid transition');
      }
      // Keep only digests and identifiers, never a token, contact or full receipt.
      snapshot = { origin, revision, orderId, receipt: digest(order), menu: digest(dishes) };
    }
    check(/^[a-f0-9-]{36}$/.test(orderId), 'Invalid saved order ID');
    for (const [prefix, token] of [
      ['', student],
      ['/shops/me', shop],
    ]) {
      const row = await call('GET', prefix + '/orders/' + orderId, token);
      check(
        row.paymentStatus === 'PAID' &&
          isDeepStrictEqual(
            row.history.map((e) => e.status),
            steps,
          ) &&
          digest(row) === snapshot.receipt,
        'Receipt or history mismatch',
      );
    }
    check(
      digest(await call('GET', menuPath, student)) === snapshot.menu,
      'Menu or availability changed',
    );
    return snapshot;
  } finally {
    await Promise.allSettled(sessions.map((token) => call('POST', '/auth/logout', token)));
  }
}
