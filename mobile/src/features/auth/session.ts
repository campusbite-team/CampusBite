import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { api, configureAuth, queryClient } from '../../shared/api/client';
import { useCart } from '../../stores/cart';
import { usePickupSelection } from '../../stores/pickup';
import { createAuthController, type SessionState } from './controller';
import { deviceSessionStorage } from './storage';

export const sessionStore = createStore<SessionState>(() => ({ status: 'restoring' }));

export function useSession<T>(selector: (state: SessionState) => T) {
  return useStore(sessionStore, selector);
}

/** Người đang đăng nhập, hoặc null. */
export function useCurrentUser() {
  return useSession((state) => (state.status === 'signedIn' ? state.session.user : null));
}

export const auth = createAuthController({
  http: api,
  storage: deviceSessionStorage,
  store: sessionStore,
  clearPrivateData: () => {
    // Chỉ xoá dữ liệu đọc; không xoá mutation (lần đăng nhập đang chạy cũng là một mutation).
    void queryClient.cancelQueries();
    queryClient.removeQueries();
    useCart.getState().clear();
    usePickupSelection.getState().select(null);
  },
});

configureAuth({ accessToken: auth.accessToken, epoch: auth.epoch, refresh: auth.refresh });
