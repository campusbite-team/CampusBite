import { isAxiosError, type AxiosInstance } from 'axios';
import type { StoreApi } from 'zustand/vanilla';
import {
  normalizeRegistration,
  savedSessionSchema,
  sessionSchema,
  SignInAfterRegisterError,
  toActive,
  type ActiveSession,
  type Registration,
  type User,
} from './model';

export type SessionState =
  /** Đang mở app; có `session` khi đang làm mới phiên đã lưu trước khi vào app. */
  | { status: 'restoring'; session?: ActiveSession }
  | { status: 'signedOut'; reason?: 'expired' }
  | { status: 'signedIn'; session: ActiveSession };

export type SessionStorage = {
  load: () => Promise<string | null>;
  save: (value: string) => Promise<void>;
  clear: () => Promise<void>;
};

type Deps = {
  http: AxiosInstance;
  storage: SessionStorage;
  store: StoreApi<SessionState>;
  /** Xoá dữ liệu của tài khoản trên máy: cache API, giỏ, điểm nhận đang chọn. */
  clearPrivateData: () => void;
};

function parseSaved(raw: string | null): ActiveSession | null {
  if (!raw) return null;
  try {
    const result = savedSessionSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function rejectedSession(error: unknown) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return status === 400 || status === 401;
}

/**
 * Vòng đời phiên theo docs/api/issue-18.md: access token chỉ ở RAM, refresh token trong kho bảo mật,
 * mở lại app thì làm mới trước khi tải dữ liệu riêng, refresh token chỉ dùng được một lần.
 */
export function createAuthController({ http, storage, store, clearPrivateData }: Deps) {
  /**
   * Đời phiên: tăng mỗi lần đăng nhập hoặc đăng xuất (làm mới token không đổi đời). Request ghi lại
   * đời lúc gửi; 401 về sau khi đã đổi tài khoản thì không gửi lại bằng token của tài khoản mới.
   */
  let epoch = 0;
  let refreshing: { epoch: number; promise: Promise<string | undefined> } | null = null;
  const nextEpoch = () => {
    epoch += 1;
    refreshing = null;
  };
  // Ghi và xoá kho bảo mật theo đúng thứ tự gọi, để lệnh xoá khi đăng xuất không bị lệnh ghi
  // của một lần làm mới phiên chạy trước đó đè lên.
  let writes: Promise<void> = Promise.resolve();
  const enqueue = (task: () => Promise<void>) => {
    writes = writes.then(task).catch(() => undefined);
    return writes;
  };

  const current = () => {
    const state = store.getState();
    return state.status === 'signedOut' ? undefined : state.session;
  };

  function persist(session: ActiveSession) {
    store.setState({ status: 'signedIn', session }, true);
    const saved = { refreshToken: session.refreshToken, user: session.user };
    return enqueue(() => storage.save(JSON.stringify(saved)));
  }

  /**
   * Thu hồi phiên trên server bằng access token. Không có access token (mở lại app lúc mất mạng)
   * hoặc token đã hết hạn thì đổi refresh token lấy token mới rồi thu hồi, để refresh token không
   * còn dùng được trên server. Mất mạng thì bỏ qua: máy đã xoá phiên (docs/api/issue-18.md).
   */
  async function revoke(session: ActiveSession) {
    const logout = (token: string) =>
      http.post('/auth/logout', undefined, {
        skipAuth: true,
        headers: { Authorization: 'Bearer ' + token },
      });
    if (session.accessToken) {
      try {
        await logout(session.accessToken);
        return;
      } catch (error) {
        if (!isAxiosError(error) || error.response?.status !== 401) return;
      }
    }
    try {
      const { data } = await http.post<unknown>(
        '/auth/refresh',
        { refreshToken: session.refreshToken },
        { skipAuth: true },
      );
      await logout(sessionSchema.parse(data).accessToken);
    } catch {
      // Phiên đã hết hạn trên server hoặc mất mạng.
    }
  }

  function signOut(reason?: 'expired') {
    const session = current();
    nextEpoch();
    store.setState({ status: 'signedOut', reason }, true);
    clearPrivateData();
    const cleared = enqueue(() => storage.clear());
    if (!session || reason === 'expired') return cleared;
    // Không bắt người dùng chờ server: mất mạng vẫn đăng xuất được trên máy.
    return Promise.all([cleared, revoke(session)]).then(() => undefined);
  }

  async function requestRefresh(used: string, started: number) {
    try {
      const { data } = await http.post<unknown>(
        '/auth/refresh',
        { refreshToken: used },
        { skipAuth: true },
      );
      const next = toActive(data);
      const latest = current();
      // Trong lúc chờ, người dùng đã đăng xuất hoặc đổi tài khoản: bỏ kết quả cũ.
      if (epoch !== started || latest?.refreshToken !== used) return undefined;
      if (next.user.id !== latest.user.id) {
        await signOut('expired');
        return undefined;
      }
      await persist(next);
      return next.accessToken;
    } catch (error) {
      if (!rejectedSession(error)) throw error;
      if (epoch === started && current()?.refreshToken === used) await signOut('expired');
      return undefined;
    }
  }

  /**
   * Làm mới phiên, gộp các lần gọi trùng nhau trong cùng đời phiên. `rejectedToken` là token vừa bị
   * server từ chối: nếu cùng đời phiên đã đổi sang token khác thì dùng luôn token mới.
   * `requestEpoch` là đời phiên lúc gửi request; khác đời hiện tại thì không gửi lại.
   */
  function refresh(rejectedToken?: string, requestEpoch?: number): Promise<string | undefined> {
    const session = current();
    if (!session || (requestEpoch !== undefined && requestEpoch !== epoch))
      return Promise.resolve(undefined);
    if (session.accessToken && rejectedToken !== session.accessToken)
      return Promise.resolve(session.accessToken);
    if (refreshing?.epoch !== epoch) {
      const started = epoch;
      const promise = requestRefresh(session.refreshToken, started).finally(() => {
        if (refreshing?.promise === promise) refreshing = null;
      });
      refreshing = { epoch: started, promise };
    }
    return refreshing.promise;
  }

  async function restore() {
    const before = store.getState();
    if (before.status !== 'restoring' || before.session) return;
    let raw: string | null = null;
    try {
      raw = await storage.load();
    } catch {
      raw = null;
    }
    const saved = parseSaved(raw);
    if (!saved) {
      if (raw) await enqueue(() => storage.clear());
      store.setState({ status: 'signedOut' }, true);
      return;
    }
    // Làm mới trước khi vào app để phiên đã bị thu hồi không lộ dữ liệu ra một thoáng.
    // Mất mạng thì vẫn vào bằng hồ sơ đã lưu; request đầu tiên sẽ làm mới lại.
    store.setState({ status: 'restoring', session: saved }, true);
    try {
      await refresh();
    } catch {
      // Lỗi mạng: giữ phiên đã lưu.
    }
    const state = store.getState();
    if (state.status === 'restoring' && state.session)
      store.setState({ status: 'signedIn', session: state.session }, true);
  }

  async function signIn(email: string, password: string): Promise<User> {
    const { data } = await http.post<unknown>(
      '/auth/login',
      { email: email.trim(), password },
      { skipAuth: true },
    );
    const session = toActive(data);
    nextEpoch();
    clearPrivateData();
    await persist(session);
    return session.user;
  }

  /** Server không trả token khi đăng ký (docs/api/issue-18.md), nên đăng nhập ngay sau đó. */
  async function register(input: Registration): Promise<User> {
    const body = normalizeRegistration(input);
    await http.post('/auth/register', body, { skipAuth: true });
    try {
      return await signIn(body.email, body.password);
    } catch {
      throw new SignInAfterRegisterError(body.email);
    }
  }

  return {
    restore,
    signIn,
    register,
    signOut: () => signOut(),
    refresh,
    accessToken: () => current()?.accessToken,
    epoch: () => epoch,
  };
}

export type AuthController = ReturnType<typeof createAuthController>;
