import NetInfo from '@react-native-community/netinfo';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

let started = false;

/** Nối TanStack Query với trạng thái mạng của máy. Gọi một lần ở layout gốc. */
export function startNetworkSync() {
  if (started) return;
  started = true;
  onlineManager.setEventListener((setOnline) =>
    // isConnected = null khi chưa xác định; coi như có mạng để không chặn lần tải đầu.
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );
}

/** Kiểm tra lại mạng ngay, dùng cho nút "Thử kết nối lại". */
export async function recheckNetwork() {
  const state = await NetInfo.refresh();
  onlineManager.setOnline(state.isConnected !== false);
  return onlineManager.isOnline();
}

export function useIsOnline() {
  return useSyncExternalStore(
    (listener) => onlineManager.subscribe(listener),
    () => onlineManager.isOnline(),
  );
}
