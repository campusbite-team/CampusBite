import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform, StatusBar, View } from 'react-native';
import { queryClient } from '../src/shared/api/client';
import { NotificationBridge, matchesRole } from '../src/features/notifications/NotificationBridge';
import { useOrderSession } from '../src/features/orders/session';
import { useRole } from '../src/stores/role';
import { startNetworkSync } from '../src/shared/api/network';
import { colors } from '../src/shared/theme';

startNetworkSync();

export default function Layout() {
  const actor = useOrderSession((s) => s.actor);
  const role = useRole((s) => s.role);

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
  // Lỗi nạp font thì vẫn mở app bằng font hệ thống, không kẹt ở màn trống.
  if (!fontsLoaded && !fontError)
    return <View style={{ flex: 1, backgroundColor: colors.canvas }} />;
  return (
    <QueryClientProvider client={queryClient}>
      {/* Nền app sáng nên chữ thanh trạng thái phải tối, mặc định Android là chữ trắng. */}
      <StatusBar barStyle="dark-content" />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}
      >
        <Stack.Protected guard={role === 'student' && actor?.user.role === 'STUDENT'}>
          <Stack.Screen name="orders/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={matchesRole(actor, role)}>
          <Stack.Screen name="notifications" />
        </Stack.Protected>
        <Stack.Protected guard={role === 'shop' && actor?.user.role === 'SHOP'}>
          <Stack.Screen name="shop-order/[id]" />
        </Stack.Protected>
      </Stack>
      <NotificationBridge />
    </QueryClientProvider>
  );
}
