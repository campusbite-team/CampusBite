import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { auth, useSession } from '../src/features/auth/session';
import { NotificationBridge } from '../src/features/notifications/NotificationBridge';
import { ShopOrderScope } from '../src/features/shop-orders/components/ShopOrderAccess';
import { queryClient } from '../src/shared/api/client';
import { startNetworkSync } from '../src/shared/api/network';
import { colors, space } from '../src/shared/theme';
import { DialogHost } from '../src/shared/ui/DialogHost';
import { ToastHost } from '../src/shared/ui/Toast';

const brandLogo = require('../assets/brand/splash-logo.png');

startNetworkSync();
void auth.restore();

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_700Bold,
  });
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) =>
      focusManager.setFocused(state === 'active'),
    );
    return () => sub.remove();
  }, []);
  const status = useSession((state) => state.status);
  const userId = useSession((state) =>
    state.status === 'signedIn' ? state.session.user.id : null,
  );
  const role = useSession((state) =>
    state.status === 'signedIn' ? state.session.user.role : null,
  );
  // Lỗi nạp font thì vẫn mở app bằng font hệ thống, không kẹt ở màn trống.
  if (!fontsLoaded && !fontError)
    return (
      <View style={s.splash}>
        <Image source={brandLogo} resizeMode="contain" style={s.splashLogo} accessible={false} />
      </View>
    );
  // Chưa đọc xong phiên đã lưu thì chưa dựng điều hướng, tránh hiện màn đăng nhập một thoáng.
  if (status === 'restoring')
    return (
      <View style={s.splash}>
        <Image source={brandLogo} resizeMode="contain" style={s.splashLogo} accessible={false} />
        <ActivityIndicator color={colors.brand} accessibilityLabel="Đang mở phiên đăng nhập" />
      </View>
    );
  return (
    <QueryClientProvider client={queryClient}>
      {/* Nền app sáng nên chữ thanh trạng thái phải tối, mặc định Android là chữ trắng. */}
      <StatusBar barStyle="dark-content" />
      {/*
        Mỗi khu vực chỉ mở khi vai trò trên tài khoản khớp. Guard đổi (đăng xuất, phiên hết hạn,
        đổi tài khoản) thì Expo Router gỡ các màn đó khỏi lịch sử, nên Back không quay lại dữ liệu
        của tài khoản trước; deep link vào khu vực khác vai sẽ bị đưa về app/index.tsx.
      */}
      <ShopOrderScope key={userId ?? 'guest'}>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}
        >
          <Stack.Screen name="index" />
          <Stack.Protected guard={role === null}>
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
          </Stack.Protected>
          <Stack.Protected guard={role === 'STUDENT'}>
            <Stack.Screen name="student" />
            <Stack.Screen name="restaurants/[id]/index" />
            <Stack.Screen
              name="restaurants/[id]/dishes/[dishId]"
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="cart" />
            <Stack.Screen name="checkout" />
            <Stack.Screen
              name="pickup"
              options={{
                presentation: 'transparentModal',
                animation: 'fade',
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            <Stack.Screen name="orders/[id]" />
          </Stack.Protected>
          <Stack.Protected guard={role === 'SHOP'}>
            <Stack.Screen name="shop" />
            <Stack.Screen name="shop-order/[id]" />
            <Stack.Screen name="shop-dish" options={{ animation: 'slide_from_bottom' }} />
          </Stack.Protected>
          <Stack.Protected guard={role !== null}>
            <Stack.Screen name="notifications" />
          </Stack.Protected>
        </Stack>
      </ShopOrderScope>
      <NotificationBridge />
      <DialogHost />
      <ToastHost />
    </QueryClientProvider>
  );
}

const s = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
  },
  splashLogo: {
    width: 200,
    height: 200,
  },
});
