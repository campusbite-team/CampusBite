import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AxiosError,
  AxiosHeaders,
  create,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { createStore } from 'zustand/vanilla';
import { installAuth } from '../src/shared/api/auth';
import { classifyError } from '../src/shared/api/errors';
import {
  createAuthController,
  type SessionState,
  type SessionStorage,
} from '../src/features/auth/controller';
import {
  checkCredentials,
  checkRegistration,
  homeOf,
  loginFailureMessage,
  registerFailureMessage,
  SignInAfterRegisterError,
  toActive,
  type ActiveSession,
} from '../src/features/auth/model';

// Ví dụ phản hồi 200 của POST /auth/login trong docs/api/openapi.yaml.
const student = {
  id: '00000000-0000-4000-8000-000000000007',
  email: 'student@example.invalid',
  role: 'STUDENT' as const,
  name: 'Sinh viên thử',
  phone: '0000000000',
};
const loginExample = {
  accessToken: 'example.access.token',
  refreshToken: 'example.refresh.token',
  expiresInSeconds: 900,
  user: student,
};

type Reply = { status: number; data?: unknown } | Error;
type Route = (config: InternalAxiosRequestConfig) => Reply | Promise<Reply>;

/** Axios với adapter giả: ghi lại mọi request và trả lời theo `route`. */
function fakeHttp(route: Route) {
  const calls: { url: string; auth?: string; body?: unknown }[] = [];
  const http = create({
    baseURL: 'http://api.test',
    adapter: async (config) => {
      const auth = config.headers.get('Authorization');
      calls.push({
        url: config.url ?? '',
        auth: typeof auth === 'string' ? auth : undefined,
        body: config.data ? JSON.parse(String(config.data)) : undefined,
      });
      const reply = await route(config);
      if (reply instanceof Error) throw reply;
      const response: AxiosResponse = {
        data: reply.data,
        status: reply.status,
        statusText: String(reply.status),
        headers: new AxiosHeaders(),
        config,
      };
      if (reply.status >= 400)
        throw new AxiosError('fail', 'ERR_BAD_REQUEST', config, undefined, response);
      return response;
    },
  });
  return { http, calls };
}

function memory(initial: string | null = null) {
  const box = { value: initial, saves: 0, clears: 0 };
  const storage: SessionStorage = {
    load: () => Promise.resolve(box.value),
    save: (value) => {
      box.value = value;
      box.saves += 1;
      return Promise.resolve();
    },
    clear: () => {
      box.value = null;
      box.clears += 1;
      return Promise.resolve();
    },
  };
  return { box, storage };
}

function setup(route: Route, saved: string | null = null) {
  const { http, calls } = fakeHttp(route);
  const { box, storage } = memory(saved);
  const store = createStore<SessionState>(() => ({ status: 'restoring' }));
  let cleared = 0;
  const auth = createAuthController({
    http,
    storage,
    store,
    clearPrivateData: () => {
      cleared += 1;
    },
  });
  installAuth(http, () => ({
    accessToken: auth.accessToken,
    epoch: auth.epoch,
    refresh: auth.refresh,
  }));
  /** Đặt sẵn trạng thái đã đăng nhập với một access token cũ. */
  const signedIn = (session: Partial<ActiveSession> = {}) =>
    store.setState(
      {
        status: 'signedIn',
        session: {
          accessToken: 'old-access',
          refreshToken: 'old-refresh',
          user: student,
          ...session,
        },
      },
      true,
    );
  return { http, calls, box, store, auth, signedIn, cleared: () => cleared };
}

const rotated = (n: number) => ({
  ...loginExample,
  accessToken: 'access-' + n,
  refreshToken: 'refresh-' + n,
});

const saved = JSON.stringify({ refreshToken: 'saved-refresh', user: student });

const offline = () => new AxiosError('Network Error', 'ERR_NETWORK');

test('the contract login example parses and an unknown role is rejected', () => {
  const session = toActive(loginExample);
  assert.equal(session.accessToken, 'example.access.token');
  assert.equal(session.user.role, 'STUDENT');
  assert.equal(homeOf(session.user), '/student');
  assert.equal(homeOf({ role: 'SHOP' }), '/shop');
  assert.throws(() => toActive({ ...loginExample, user: { ...student, role: 'ADMIN' } }));
});

test('credentials are checked before spending a login attempt', () => {
  assert.deepEqual(checkCredentials('', ''), {
    email: 'Nhập email.',
    password: 'Nhập mật khẩu.',
  });
  assert.equal(checkCredentials('not-an-email', 'longenough').email, 'Email chưa đúng định dạng.');
  assert.match(checkCredentials('a@b.vn', 'short').password ?? '', /từ 8 đến 128/);
  assert.deepEqual(checkCredentials('  a@b.vn ', 'longenough'), {});
});

test('login failures read by code and kind, not by server message', () => {
  assert.equal(
    loginFailureMessage({ kind: 'auth', status: 401, code: 'INVALID_CREDENTIALS' }),
    'Email hoặc mật khẩu không đúng.',
  );
  assert.match(loginFailureMessage({ kind: 'request', status: 429 }), /quá nhiều lần/);
  assert.match(loginFailureMessage({ kind: 'offline' }), /Chưa có kết nối mạng/);
  assert.match(loginFailureMessage({ kind: 'server', status: 500 }), /sự cố/);
});

const newStudent = {
  name: '  Sinh viên thử ',
  phone: '000 000.0000',
  email: ' student@example.invalid ',
  password: 'only-for-examples',
};

test('registration is checked field by field against the contract', () => {
  assert.deepEqual(checkRegistration(newStudent), {});
  assert.deepEqual(checkRegistration({ ...newStudent, phone: '+84 901 234 567' }), {});
  assert.deepEqual(
    Object.keys(checkRegistration({ name: ' ', phone: '', email: '', password: '' })),
    ['name', 'phone', 'email', 'password'],
  );
  for (const phone of ['090123456', '09012345678', '1901234567', '09012abc67'])
    assert.match(checkRegistration({ ...newStudent, phone }).phone ?? '', /10 chữ số/);
  assert.match(checkRegistration({ ...newStudent, name: 'x'.repeat(201) }).name ?? '', /200/);
});

test('registering sends only contract fields, then signs in', async () => {
  const t = setup((config) =>
    config.url === '/auth/register'
      ? { status: 201, data: student }
      : { status: 200, data: loginExample },
  );
  t.store.setState({ status: 'signedOut' }, true);
  assert.equal((await t.auth.register(newStudent)).id, student.id);
  assert.equal(t.store.getState().status, 'signedIn');
  assert.deepEqual(t.calls, [
    {
      url: '/auth/register',
      auth: undefined,
      body: {
        name: 'Sinh viên thử',
        phone: '0000000000',
        email: 'student@example.invalid',
        password: 'only-for-examples',
      },
    },
    {
      url: '/auth/login',
      auth: undefined,
      body: { email: 'student@example.invalid', password: 'only-for-examples' },
    },
  ]);
});

test('a shop registration needs its name and address and sends them trimmed', async () => {
  const shop = { name: ' Quán mới ', address: ' Cổng C ' };
  assert.deepEqual(checkRegistration({ ...newStudent, shop }), {});
  assert.deepEqual(
    Object.keys(checkRegistration({ ...newStudent, shop: { name: ' ', address: '' } })),
    ['shopName', 'shopAddress'],
  );
  const t = setup((config) =>
    config.url === '/auth/register'
      ? { status: 201, data: student }
      : { status: 200, data: loginExample },
  );
  await t.auth.register({ ...newStudent, shop });
  assert.deepEqual((t.calls[0].body as { shop: unknown }).shop, {
    name: 'Quán mới',
    address: 'Cổng C',
  });
});

test('a taken email stops before sign-in; a failed sign-in says the account exists', async () => {
  const taken = setup(() => ({ status: 409, data: { code: 'EMAIL_IN_USE', message: 'x' } }));
  await assert.rejects(taken.auth.register(newStudent), (error) => {
    assert.match(registerFailureMessage(classifyError(error)), /đã có tài khoản/);
    return true;
  });
  assert.equal(taken.calls.length, 1);
  const cut = setup((config) =>
    config.url === '/auth/register' ? { status: 201, data: student } : offline(),
  );
  await assert.rejects(
    cut.auth.register(newStudent),
    (error) =>
      error instanceof SignInAfterRegisterError && error.email === 'student@example.invalid',
  );
  assert.match(registerFailureMessage({ kind: 'offline' }), /Chưa có kết nối mạng/);
  assert.match(registerFailureMessage({ kind: 'request', status: 429 }), /quá nhiều lần/);
  assert.match(registerFailureMessage({ kind: 'server', status: 500 }), /sự cố/);
});

test('signing in stores the session, clears the previous data and attaches the token', async () => {
  const t = setup((config) =>
    config.url === '/auth/login'
      ? { status: 200, data: loginExample }
      : { status: 200, data: { items: [] } },
  );
  t.store.setState({ status: 'signedOut' }, true);
  const user = await t.auth.signIn('  student@example.invalid ', 'only-for-examples');
  assert.equal(user.role, 'STUDENT');
  assert.equal(t.store.getState().status, 'signedIn');
  assert.equal(t.cleared(), 1);
  // Kho bảo mật chỉ giữ refresh token và hồ sơ, access token chỉ ở RAM.
  assert.deepEqual(JSON.parse(t.box.value ?? '{}'), {
    refreshToken: 'example.refresh.token',
    user: student,
  });
  assert.deepEqual(t.calls[0], {
    url: '/auth/login',
    auth: undefined,
    body: { email: 'student@example.invalid', password: 'only-for-examples' },
  });
  await t.http.get('/restaurants');
  assert.equal(t.calls[1]?.auth, 'Bearer example.access.token');
});

test('a wrong password leaves the user signed out with INVALID_CREDENTIALS', async () => {
  const t = setup(() => ({
    status: 401,
    data: { code: 'INVALID_CREDENTIALS', message: 'Email hoặc mật khẩu không đúng.' },
  }));
  t.store.setState({ status: 'signedOut' }, true);
  const error = await t.auth.signIn('a@b.vn', 'wrong-password').catch((e: unknown) => e);
  assert.equal(classifyError(error).code, 'INVALID_CREDENTIALS');
  assert.equal(t.store.getState().status, 'signedOut');
  assert.equal(t.box.saves, 0);
  // Lỗi 401 của chính /auth/login không kích hoạt làm mới phiên.
  assert.equal(t.calls.length, 1);
});

const unauthenticated = {
  status: 401,
  data: { code: 'UNAUTHENTICATED', message: 'Phiên không hợp lệ.' },
};

test('parallel 401s refresh once and retry each request with the new token', async () => {
  let refreshes = 0;
  const t = setup(async (config) => {
    if (config.url === '/auth/refresh') {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { status: 200, data: rotated(1) };
    }
    const auth = config.headers.get('Authorization');
    return auth === 'Bearer access-1'
      ? { status: 200, data: { url: config.url } }
      : unauthenticated;
  });
  t.signedIn();
  const [a, b] = await Promise.all([t.http.get('/orders'), t.http.get('/me')]);
  assert.deepEqual([a.data, b.data], [{ url: '/orders' }, { url: '/me' }]);
  assert.equal(refreshes, 1);
  assert.deepEqual(t.calls.find((c) => c.url === '/auth/refresh')?.body, {
    refreshToken: 'old-refresh',
  });
  assert.equal(JSON.parse(t.box.value ?? '{}').refreshToken, 'refresh-1');
  // Request bị từ chối với token cũ sau khi đã đổi token: dùng luôn token mới, không làm mới thêm.
  assert.equal(await t.auth.refresh('old-access'), 'access-1');
  await t.http.get('/orders');
  assert.equal(refreshes, 1);
});

test('a rejected refresh token signs out as expired and wipes the device', async () => {
  const t = setup(() => unauthenticated, saved);
  t.signedIn();
  const error = await t.http.get('/orders').catch((e: unknown) => e);
  assert.equal(classifyError(error).kind, 'auth');
  assert.deepEqual(t.store.getState(), { status: 'signedOut', reason: 'expired' });
  assert.equal(t.box.value, null);
  assert.equal(t.cleared(), 1);
  // Phiên hết hạn thì không gọi /auth/logout bằng token đã chết.
  assert.equal(
    t.calls.some((c) => c.url === '/auth/logout'),
    false,
  );
});

test('a 403 keeps the session and does not refresh', async () => {
  const t = setup(() => ({ status: 403, data: { code: 'FORBIDDEN', message: 'Sai vai trò.' } }));
  t.signedIn();
  const error = await t.http.get('/shops/me').catch((e: unknown) => e);
  assert.equal(classifyError(error).code, 'FORBIDDEN');
  assert.equal(t.store.getState().status, 'signedIn');
  assert.equal(t.calls.length, 1);
});

test('losing the network while refreshing keeps the session and reports offline', async () => {
  const t = setup(
    (config) => (config.url === '/auth/refresh' ? offline() : unauthenticated),
    saved,
  );
  t.signedIn();
  const error = await t.http.get('/orders').catch((e: unknown) => e);
  assert.equal(classifyError(error).kind, 'offline');
  assert.equal(t.store.getState().status, 'signedIn');
  assert.notEqual(t.box.value, null);
});

test('signing out revokes on the server and still wipes the device when that call fails', async () => {
  const t = setup((config) => (config.url === '/auth/logout' ? offline() : { status: 204 }), saved);
  t.signedIn();
  await t.auth.signOut();
  assert.deepEqual(t.store.getState(), { status: 'signedOut', reason: undefined });
  assert.equal(t.box.value, null);
  assert.equal(t.cleared(), 1);
  const logout = t.calls.find((c) => c.url === '/auth/logout');
  assert.equal(logout?.auth, 'Bearer old-access');
  assert.equal(t.auth.accessToken(), undefined);
});

test('a refresh that finishes after sign-out does not bring the old session back', async () => {
  let release: () => void = () => undefined;
  const t = setup(async (config) => {
    if (config.url === '/auth/refresh') {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return { status: 200, data: rotated(2) };
    }
    if (config.url === '/auth/logout') return { status: 204 };
    return unauthenticated;
  }, saved);
  t.signedIn();
  const pending = t.http.get('/orders').catch((e: unknown) => e);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await t.auth.signOut();
  release();
  await pending;
  assert.equal(t.store.getState().status, 'signedOut');
  assert.equal(t.box.value, null);
});

test('a late refresh does not touch the account that signed in afterwards', async () => {
  let release: () => void = () => undefined;
  const shop = { ...student, id: '00000000-0000-4000-8000-000000000021', role: 'SHOP' as const };
  const t = setup(async (config) => {
    if (config.url === '/auth/refresh') {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return { status: 200, data: rotated(4) };
    }
    if (config.url === '/auth/login')
      return { status: 200, data: { ...rotated(5), user: { ...shop, shopId: shop.id } } };
    if (config.url === '/auth/logout') return { status: 204 };
    return unauthenticated;
  }, saved);
  t.signedIn();
  const pending = t.http.get('/orders').catch((e: unknown) => e);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await t.auth.signOut();
  await t.auth.signIn('shop@example.invalid', 'only-for-examples');
  release();
  await pending;
  const state = t.store.getState();
  assert.equal(state.status === 'signedIn' && state.session.user.role, 'SHOP');
  assert.equal(JSON.parse(t.box.value ?? '{}').refreshToken, 'refresh-5');
});

const shopUser = {
  ...student,
  id: '00000000-0000-4000-8000-000000000021',
  email: 'shop1@example.invalid',
  role: 'SHOP' as const,
  shopId: '00000000-0000-4000-8000-000000000001',
};

test("a 401 from the previous account is not replayed with the new account's token", async () => {
  let release: () => void = () => undefined;
  const t = setup(async (config) => {
    if (config.url === '/auth/login')
      return { status: 200, data: { ...rotated(7), user: shopUser } };
    if (config.url === '/auth/logout') return { status: 204 };
    if (config.url === '/orders' && config.headers.get('Authorization') === 'Bearer old-access') {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return unauthenticated;
    }
    return { status: 200, data: { ok: true } };
  });
  t.signedIn();
  const pending = t.http.post('/orders', { from: 'A' }).catch((e: unknown) => e);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await t.auth.signOut();
  await t.auth.signIn('shop1@example.invalid', 'only-for-examples');
  release();
  assert.equal(classifyError(await pending).kind, 'auth');
  const replays = t.calls.filter((c) => c.url === '/orders' && c.auth === 'Bearer access-7');
  assert.equal(replays.length, 0);
  assert.equal(
    t.calls.some((c) => c.url === '/auth/refresh'),
    false,
  );
});

test('a refresh left over from the previous account is not shared with the new one', async () => {
  let releaseOld: () => void = () => undefined;
  const t = setup(async (config) => {
    const body = config.data ? JSON.parse(String(config.data)) : {};
    if (config.url === '/auth/refresh' && body.refreshToken === 'old-refresh') {
      await new Promise<void>((resolve) => {
        releaseOld = resolve;
      });
      return { status: 200, data: rotated(8) };
    }
    if (config.url === '/auth/refresh' && body.refreshToken === 'refresh-9')
      return { status: 200, data: { ...rotated(10), user: shopUser } };
    if (config.url === '/auth/login')
      return { status: 200, data: { ...rotated(9), user: shopUser } };
    if (config.url === '/auth/logout') return { status: 204 };
    return config.headers.get('Authorization') === 'Bearer access-10'
      ? { status: 200, data: { ok: true } }
      : unauthenticated;
  });
  t.signedIn();
  const oldRequest = t.http.get('/orders').catch((e: unknown) => e);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await t.auth.signOut();
  await t.auth.signIn('shop1@example.invalid', 'only-for-examples');
  const response = await t.http.get('/shops/me');
  assert.deepEqual(response.data, { ok: true });
  releaseOld();
  await oldRequest;
  assert.equal(t.auth.accessToken(), 'access-10');
});

test('signing out without an access token still revokes the session on the server', async () => {
  const t = setup((config) =>
    config.url === '/auth/refresh' ? { status: 200, data: rotated(11) } : { status: 204 },
  );
  t.signedIn({ accessToken: undefined });
  await t.auth.signOut();
  assert.deepEqual(
    t.calls.map((c) => [c.url, c.auth]),
    [
      ['/auth/refresh', undefined],
      ['/auth/logout', 'Bearer access-11'],
    ],
  );
});

test('signing out with an expired access token refreshes and then revokes', async () => {
  const t = setup((config) => {
    if (config.url === '/auth/refresh') return { status: 200, data: rotated(12) };
    return config.headers.get('Authorization') === 'Bearer access-12'
      ? { status: 204 }
      : unauthenticated;
  });
  t.signedIn();
  await t.auth.signOut();
  assert.deepEqual(
    t.calls.map((c) => [c.url, c.auth]),
    [
      ['/auth/logout', 'Bearer old-access'],
      ['/auth/refresh', undefined],
      ['/auth/logout', 'Bearer access-12'],
    ],
  );
  assert.equal(t.store.getState().status, 'signedOut');
});

test('reopening the app refreshes the saved session before entering', async () => {
  const states: string[] = [];
  const t = setup(() => ({ status: 200, data: rotated(3) }), saved);
  t.store.subscribe((state) => states.push(state.status));
  await t.auth.restore();
  assert.equal(t.auth.accessToken(), 'access-3');
  assert.equal(JSON.parse(t.box.value ?? '{}').refreshToken, 'refresh-3');
  // Không lộ app ra trước khi làm mới xong.
  assert.deepEqual(states, ['restoring', 'signedIn']);
});

test('reopening offline enters with the saved profile and refreshes on the first request', async () => {
  let online = false;
  const t = setup((config) => {
    if (!online) return offline();
    if (config.url === '/auth/refresh') return { status: 200, data: rotated(6) };
    return config.headers.get('Authorization') === 'Bearer access-6'
      ? { status: 200, data: { items: [] } }
      : unauthenticated;
  }, saved);
  await t.auth.restore();
  const state = t.store.getState();
  assert.equal(state.status === 'signedIn' && state.session.user.id, student.id);
  assert.equal(t.auth.accessToken(), undefined);
  online = true;
  const response = await t.http.get('/restaurants');
  assert.deepEqual(response.data, { items: [] });
});

test('reopening with a revoked session lands on login as expired', async () => {
  const t = setup(() => unauthenticated, saved);
  await t.auth.restore();
  assert.deepEqual(t.store.getState(), { status: 'signedOut', reason: 'expired' });
  assert.equal(t.box.value, null);
});

test('a corrupted saved session is discarded', async () => {
  const t = setup(() => offline(), '{"refreshToken":1');
  await t.auth.restore();
  assert.deepEqual(t.store.getState(), { status: 'signedOut' });
  assert.equal(t.box.value, null);
});
