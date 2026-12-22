import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { space } from '../../shared/theme';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { StateView } from '../../shared/ui/StateView';

/** S06 · Thanh toán. Xác nhận và gửi đơn làm ở #26; màn này giữ chỗ để giỏ đi tiếp được. */
export default function CheckoutScreen() {
  const router = useRouter();
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/student'));
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Thanh toán" onBack={goBack} />
      <View style={s.body}>
        <StateView
          state="empty"
          icon="orders"
          title="Chưa mở đặt món"
          detail="Bước xác nhận và gửi đơn đang được hoàn thiện. Giỏ của bạn vẫn được giữ."
          action={{ label: 'Quay lại giỏ', onPress: goBack }}
        />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({ body: { flex: 1, justifyContent: 'center', padding: space.screen } });
