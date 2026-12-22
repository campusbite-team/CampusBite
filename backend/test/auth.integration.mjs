import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import jwt from 'jsonwebtoken';
import { accounts, provision } from '../prisma/provision.mjs';

const passwords = {};
const registeredPassword = randomBytes(20).toString('hex');
const id = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

export function checkLogs(logs) {
  const secrets = [
    ...Object.values(passwords),
    registeredPassword,
    process.env.JWT_ACCESS_SECRET,
    process.env.JWT_REFRESH_SECRET,
  ];
  assert.ok(!secrets.some((secret) => logs.includes(secret)), 'API logged credentials');
  assert.ok(!/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/.test(logs), 'API logged a JWT');
}

export async function prepareAccounts(db) {
  const dir = mkdtempSync(join(tmpdir(), 'campusbite-auth-'));
  const file = join(dir, '.env.auth.local');
  try {
    assert.equal(await provision(db, file), 4);
    const original = readFileSync(file, 'utf8');
    assert.equal(await provision(db, file), 0);
    assert.ok(original === readFileSync(file, 'utf8'), 'setup replaced local credentials');
    const config = parseEnv(original);
    assert.equal(new Set(Object.values(config)).size, 6);
    for (const account of accounts)
      passwords[account] = config[account.toUpperCase() + '_PASSWORD'];
    for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) process.env[key] = config[key];
  } finally {
    rmSync(file, { force: true });
    rmdirSync(dir);
  }
  const rows = await db.user.findMany();
  assert.equal(new Set(rows.map((row) => row.passwordHash)).size, 4);
  assert.ok(
    rows.every(
      (row) =>
        row.passwordHash?.startsWith('scrypt-') &&
        !Object.values(passwords).includes(row.passwordHash),
    ),
  );
  console.log(
    'PASS local auth setup x2: four hashed passwords, stable signing keys and credentials',
  );
}

async function call(base, path, method, status, token, body, headers = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...headers,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  assert.ok(
    [status].flat().includes(response.status),
    method + ' ' + path + ' returned ' + response.status,
  );
  const data = response.status === 204 ? undefined : await response.json();
  if (
    response.status === 200 &&
    (path === '/auth/login' || path === '/auth/refresh' || path === '/me')
  )
    assert.match(response.headers.get('cache-control'), /no-store/);
  if (response.status === 403) assert.equal(data.code, 'FORBIDDEN');
  if (response.status === 404) assert.equal(data.code, 'NOT_FOUND');
  if (response.status === 401 && path !== '/auth/login') assert.equal(data.code, 'UNAUTHENTICATED');
  return data;
}

export async function checkAuth(base, db, swagger) {
  const send = (...args) => call(base, ...args);
  const login = (email, password) => send('/auth/login', 'POST', 200, null, { email, password });
  const me = (token, status = 200) => send('/me', 'GET', status, token);
  const refresh = (refreshToken, status = 200) =>
    send('/auth/refresh', 'POST', status, null, { refreshToken });
  const logout = (token) => send('/auth/logout', 'POST', 204, token);
  const student = {
    email: 'NewUser@example.invalid',
    name: 'Sinh viên thử',
    phone: '0123456789',
    password: registeredPassword,
  };
  const register = (body, status) => send('/auth/register', 'POST', status, null, body);
  for (const extra of [
    { role: 'SHOP' },
    { shopId: id(1) },
    { studentId: id(20) },
    { password: 'short' },
  ]) {
    const error = await register({ ...student, ...extra }, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.ok(!JSON.stringify(error).includes(student.password));
  }
  assert.equal(await db.user.count(), 4);
  const created = await register(student, 201);
  assert.deepEqual(Object.keys(created).sort(), ['email', 'id', 'name', 'phone', 'role']);
  assert.equal(created.email, student.email.toLowerCase());
  assert.equal(created.role, 'STUDENT');
  assert.equal((await register({ ...student, email: created.email }, 409)).code, 'EMAIL_IN_USE');
  for (const email of [student.email, 'missing@example.invalid']) {
    const error = await send('/auth/login', 'POST', 401, null, {
      email,
      password: randomBytes(12).toString('hex'),
    });
    assert.equal(error.code, 'INVALID_CREDENTIALS');
  }
  assert.equal(await db.authSession.count(), 0);
  const publicPaths = ['/auth/register', '/auth/login', '/auth/refresh', '/health'];
  for (const [path, operations] of Object.entries(swagger.paths)) {
    const route = path.replace(/^\/api\/v1/, '');
    if (publicPaths.includes(route)) continue;
    for (const [verb, op] of Object.entries(operations)) {
      assert.ok(
        op.security?.some((s) => 'bearer' in s),
        verb + ' ' + path,
      );
      assert.ok(op.responses['401'], path);
      await send(route.replace(/\{[^}]+\}/g, id(1)), verb.toUpperCase(), 401);
    }
  }
  const session = await login(student.email, student.password);
  assert.deepEqual(Object.keys(session).sort(), [
    'accessToken',
    'expiresInSeconds',
    'refreshToken',
    'user',
  ]);
  assert.equal(session.expiresInSeconds, 900);
  assert.deepEqual(session.user, created);
  assert.deepEqual(await me(session.accessToken), created);
  const stored = await db.authSession.findFirstOrThrow({ where: { userId: created.id } });
  assert.ok(!JSON.stringify(stored).includes(session.refreshToken));
  await me('invalid', 401);
  await me(session.refreshToken, 401);
  await refresh(session.accessToken, 401);
  const { exp, ...claims } = jwt.decode(session.accessToken);
  assert.ok(exp > claims.iat);
  await me(jwt.sign({ ...claims, exp: 1 }, process.env.JWT_ACCESS_SECRET), 401);
  await me(
    jwt.sign({ ...claims, exp, role: 'SHOP', shopId: id(1) }, process.env.JWT_ACCESS_SECRET),
    401,
  );
  await me(jwt.sign({ ...claims, exp }, randomBytes(32)), 401);
  const competing = await Promise.all([
    refresh(session.refreshToken, [200, 401]),
    refresh(session.refreshToken, [200, 401]),
  ]);
  assert.equal(competing.filter((r) => r.code === 'UNAUTHENTICATED').length, 1);
  const rotated = competing.find((r) => r.accessToken);
  assert.ok(rotated && rotated.refreshToken !== session.refreshToken);
  assert.equal(jwt.decode(rotated.accessToken).sid, claims.sid);
  await me(session.accessToken, 401);
  await refresh(session.refreshToken, 401);
  assert.deepEqual(await me(rotated.accessToken), created);
  const parallel = await login(created.email, student.password);
  await logout(rotated.accessToken);
  await me(rotated.accessToken, 401);
  await refresh(rotated.refreshToken, 401);
  assert.deepEqual(await me(parallel.accessToken), created);
  await db.authSession.update({
    where: { id: jwt.decode(parallel.accessToken).sid },
    data: { expiresAt: new Date(0) },
  });
  await me(parallel.accessToken, 401);
  await refresh(parallel.refreshToken, 401);
  console.log(
    'PASS registration, credential errors, all protected routes, expiry, refresh race, replay and logout isolation',
  );

  const [a, owner, b, other] = await Promise.all(
    accounts.map((k) => login(k + '@example.invalid', passwords[k])),
  );
  assert.equal(a.user.defaultPickupPointId, id(2));
  assert.ok(!('shopId' in a.user));
  assert.equal(owner.user.role, 'SHOP');
  assert.equal(owner.user.shopId, id(1));
  assert.ok(!('defaultPickupPointId' in owner.user));
  assert.deepEqual(await me(owner.accessToken), owner.user);
  const tokens = { student: a.accessToken, owner: owner.accessToken, other: other.accessToken };
  const read = (path, token, status = 200) => send(path, 'GET', status, token);
  const edit = (path, token, body, status) => send(path, 'PATCH', status, token, body);
  const checkout = {
    restaurantId: id(1),
    pickupPointId: id(2),
    paymentMethod: 'COD',
    expectedTotal: 60000,
    items: [{ dishId: id(3), quantity: 1 }],
  };
  const headers = { 'Idempotency-Key': crypto.randomUUID() };
  const order = await send('/orders', 'POST', 201, b.accessToken, checkout, headers);
  const independent = await send('/orders', 'POST', 201, a.accessToken, checkout, headers);
  assert.notEqual(independent.id, order.id);
  assert.equal(independent.customer.name, a.user.name);
  assert.equal(order.customer.name, b.user.name);
  const orderPath = '/orders/' + order.id;
  assert.deepEqual(await read(orderPath, b.accessToken), order);
  assert.equal((await read('/shops/me', tokens.owner)).restaurant.id, id(1));
  assert.equal((await read('/shops/me', tokens.other)).restaurant.id, id(11));
  assert.ok((await read('/shops/me/orders', tokens.owner)).items.some((o) => o.id === order.id));
  assert.ok(!(await read('/shops/me/orders', tokens.other)).items.some((o) => o.id === order.id));
  const snapshot = async () =>
    JSON.stringify(
      await db.$transaction([
        db.restaurant.findMany({ orderBy: { id: 'asc' } }),
        db.dish.findMany({ orderBy: { id: 'asc' } }),
        db.order.findMany({ orderBy: { id: 'asc' } }),
        db.orderEvent.findMany({ orderBy: [{ orderId: 'asc' }, { version: 'asc' }] }),
        db.payment.findMany({ orderBy: { orderId: 'asc' } }),
      ]),
    );
  const before = await snapshot();
  await read(orderPath, tokens.student, 404);
  await read(orderPath + '?studentId=' + b.user.id, tokens.student, 404);
  await edit(orderPath, 'invalid', { status: 'CANCELLED' }, 401);
  await edit(orderPath, tokens.student, { status: 'CANCELLED' }, 404);
  await edit(orderPath, tokens.owner, { status: 'CANCELLED' }, 403);
  await send('/orders/' + id(6) + '/payment/report', 'POST', 403, b.accessToken, undefined, {
    'If-Match': '"2"',
  });
  await read('/restaurants', tokens.owner, 403);
  await read('/pickup-points', tokens.owner, 403);
  for (const path of ['', '/summary', '/dishes', '/orders']) {
    await read('/shops/me' + path, tokens.student, 403);
    await read('/shops/' + id(1) + path, tokens.other, 403);
  }
  const own = '/shops/me';
  const foreign = '/shops/' + id(1);
  await edit(own, tokens.student, { isOpen: false }, 403);
  await edit(foreign, tokens.other, { isOpen: false }, 403);
  await edit(own, tokens.other, { shopId: id(1), isOpen: false }, 400);
  await edit(own + '/dishes/' + id(3), tokens.other, { price: 1 }, 404);
  await send(own + '/orders/' + id(6) + '/payment/confirm', 'POST', 403, tokens.other, undefined, {
    'If-Match': '"2"',
  });
  await send(foreign + '/dishes', 'POST', 403, tokens.other, { name: 'X', price: 1 });
  await edit(own + orderPath, tokens.other, { status: 'PREPARING', etaMinutes: 20 }, 403);
  await edit(foreign + orderPath, tokens.other, { status: 'PREPARING', etaMinutes: 20 }, 403);
  assert.ok((await snapshot()) === before, 'denied access changed business data');
  assert.equal(
    (await edit(orderPath, b.accessToken, { status: 'CANCELLED' }, 200)).status,
    'CANCELLED',
  );
  await logout(b.accessToken);
  await read(orderPath, b.accessToken, 401);
  let limited = false;
  for (let i = 0; i < 11 && !limited; i++) {
    const failure = await send('/auth/login', 'POST', [401, 429], null, {
      email: created.email,
      password: 'wrong-credentials',
    });
    limited = failure.code === 'RATE_LIMITED';
  }
  assert.ok(limited, 'login attempts should be limited');
  // A direct client must not be allowed to choose a new quota by sending an IP header.
  const spoofed = await send(
    '/auth/login',
    'POST',
    429,
    null,
    { email: created.email, password: 'wrong-credentials' },
    { 'X-Forwarded-For': '192.0.2.100' },
  );
  assert.equal(spoofed.code, 'RATE_LIMITED');
  console.log(
    'PASS two students and shops: scoped orders, menu, summary, QR, state unchanged after denied requests, login limit',
  );
  return tokens;
}

export async function checkProxyLimit(base) {
  const login = (forwarded, status, password = 'wrong-credentials') =>
    call(
      base,
      '/auth/login',
      'POST',
      status,
      null,
      { email: 'student1@example.invalid', password },
      { 'X-Forwarded-For': forwarded },
    );
  // The proxy appends the actual client IP after any caller-supplied prefix.
  for (let i = 1; i <= 10; i++) {
    const failure = await login('192.0.2.' + i + ', 198.51.100.1', 401);
    assert.equal(failure.code, 'INVALID_CREDENTIALS');
  }
  assert.equal((await login('192.0.2.11, 198.51.100.1', 429)).code, 'RATE_LIMITED');
  const other = await login('198.51.100.2', 200, passwords.student1);
  assert.equal(other.user.role, 'STUDENT');
  await call(base, '/auth/logout', 'POST', 204, other.accessToken);
  console.log(
    'PASS login limits isolate client IPs behind a trusted proxy and ignore spoofed prefixes',
  );
}
