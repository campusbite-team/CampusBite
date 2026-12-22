import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import { api, configureAuth, queryClient } from '../../shared/api/client';
import { useOrderAttempt } from '../../stores/attempt';
import { useCart } from '../../stores/cart';
import { createDrafts } from '../../stores/draft';
import { draftFiles } from '../../stores/draftFiles';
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
    useOrderAttempt.getState().setAttempt(null);
  },
});

// Chạy trước clearPrivateData: đăng xuất đổi trạng thái phiên rồi mới xoá dữ liệu trong RAM.
const drafts = createDrafts(draftFiles);
sessionStore.subscribe((state) => {
  if (state.status === 'signedOut') drafts.close({ keepCart: state.reason === 'expired' });
  else if (state.status === 'signedIn' && state.session.user.role === 'STUDENT')
    drafts.open(state.session.user.id);
});

configureAuth({ accessToken: auth.accessToken, epoch: auth.epoch, refresh: auth.refresh });
