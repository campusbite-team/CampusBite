import { useRouter } from 'expo-router';
import { StyleSheet } from 'react-native';
import { colors, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import { Icon } from '../../shared/ui/Icon';
import { useSelectedPickupName } from './usePickupPoints';

/** CB/Location/Compact: điểm nhận đang chọn, bấm để đổi. */
export function PickupSelector() {
  const router = useRouter();
  const pickupName = useSelectedPickupName();
  return (
    <Card
      tone="cream"
      rounded="control"
      onPress={() => router.push('/pickup')}
      accessibilityLabel={`Điểm nhận: ${pickupName ?? 'chưa chọn'}. Bấm để đổi`}
      style={s.row}
    >
      <Icon name="pin" />
      <AppText variant="bodyStrong" color={colors.brand} style={s.flex}>
        {pickupName ? `Nhận tại ${pickupName}` : 'Chọn điểm nhận món'}
      </AppText>
      <Icon name="chevronDown" size={20} />
    </Card>
  );
}

const s = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    paddingHorizontal: 14,
    paddingVertical: space.sm,
  },
  flex: { flex: 1 },
});
