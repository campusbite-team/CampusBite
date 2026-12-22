import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { SessionStorage } from './controller';

const KEY = 'campusbite.session';

/**
 * Android: Keystore qua expo-secure-store. Web (chỉ để dev) không có kho bảo mật nên giữ phiên trong
 * bộ nhớ; tải lại trang là phải đăng nhập lại, không ghi token vào localStorage.
 */
function memoryStorage(): SessionStorage {
  let value: string | null = null;
  return {
    load: () => Promise.resolve(value),
    save: (next) => {
      value = next;
      return Promise.resolve();
    },
    clear: () => {
      value = null;
      return Promise.resolve();
    },
  };
}

const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export const deviceSessionStorage: SessionStorage =
  Platform.OS === 'web'
    ? memoryStorage()
    : {
        load: () => SecureStore.getItemAsync(KEY, options),
        save: (value) => SecureStore.setItemAsync(KEY, value, options),
        clear: () => SecureStore.deleteItemAsync(KEY, options),
      };
