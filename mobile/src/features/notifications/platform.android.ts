import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import * as Expo from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import type { Device } from './device';

// In foreground we show a single in-app notice after verifying the order.
Expo.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
let latestToken: Expo.DevicePushToken | undefined;
const key = 'campusbite.push.device';
export const device: Device = {
  async permission(ask) {
    await Expo.setNotificationChannelAsync('orders', {
      name: 'Đơn hàng',
      importance: Expo.AndroidImportance.HIGH,
    });
    let p = await Expo.getPermissionsAsync();
    if (!p.granted && ask && p.canAskAgain) p = await Expo.requestPermissionsAsync();
    if (!p.granted)
      return !p.canAskAgain ? 'blocked' : p.status === 'undetermined' ? 'ask' : 'denied';
    const channel = await Expo.getNotificationChannelAsync('orders');
    return channel?.importance === Expo.AndroidImportance.NONE ? 'blocked' : 'granted';
  },
  async id() {
    const existing = await SecureStore.getItemAsync(key);
    if (existing) return existing;
    const id = randomUUID();
    await SecureStore.setItemAsync(key, id);
    return id;
  },
  async token() {
    const projectId =
      Constants.easConfig?.projectId ??
      Constants.expoConfig?.extra?.eas?.projectId ??
      process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
    if (!projectId) return null;
    return (await Expo.getExpoPushTokenAsync({ projectId, devicePushToken: latestToken })).data;
  },
  async clear() {
    Expo.clearLastNotificationResponse();
    await Expo.dismissAllNotificationsAsync();
  },
  listen(receive, open, rotate) {
    const tap = (response: Expo.NotificationResponse) => {
      if (response.actionIdentifier === Expo.DEFAULT_ACTION_IDENTIFIER)
        open(response.notification.request.content.data);
      Expo.clearLastNotificationResponse();
    };
    const subscriptions = [
      Expo.addNotificationReceivedListener((n) => receive(n.request.content.data)),
      Expo.addNotificationResponseReceivedListener(tap),
      Expo.addPushTokenListener((token) => {
        if (latestToken?.data === token.data) return;
        latestToken = token;
        rotate();
      }),
    ];
    const last = Expo.getLastNotificationResponse();
    if (last) tap(last);
    return () => subscriptions.forEach((sub) => sub.remove());
  },
};
