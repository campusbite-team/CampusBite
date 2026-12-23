import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { colors, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import type { ShopOrderAccount } from '../../shop-orders/api/orders';
import { shopAvailabilityMutation } from '../availability';

type Props = { account: ShopOrderAccount; isOpen: boolean | undefined };

/** Công tắc nhận đơn mới. `isOpen` là undefined khi chưa biết trạng thái trên server. */
export function AvailabilityCard({ account, isOpen }: Props) {
  const client = useQueryClient();
  const mutation = useMutation(shopAvailabilityMutation(client, account));
  const saving = useRef(false);
  const failure = mutation.isError ? classifyError(mutation.error) : undefined;

  function save(next: boolean) {
    if (saving.current) return;
    saving.current = true;
    mutation.mutate(next, {
      onSettled: () => {
        saving.current = false;
      },
    });
  }

  return (
    <Card style={s.card}>
      <View style={s.row}>
        <View style={s.text}>
          <AppText variant="section">Nhận đơn</AppText>
          <AppText
            variant="caption"
            color={isOpen && !mutation.isPending ? colors.success : colors.muted}
            accessibilityLiveRegion="polite"
          >
            {statusText(isOpen, mutation.isPending)}
          </AppText>
        </View>
        {isOpen !== undefined && (
          <View style={s.toggle}>
            <Switch
              value={isOpen}
              onValueChange={save}
              disabled={mutation.isPending}
              hitSlop={space.sm}
              accessibilityLabel="Nhận đơn"
              accessibilityState={{ busy: mutation.isPending }}
              trackColor={{ false: colors.border, true: colors.success }}
              thumbColor={colors.card}
            />
          </View>
        )}
      </View>
      {failure && (
        <AppText color={colors.danger} accessibilityLiveRegion="polite">
          {failure.kind === 'offline'
            ? 'Mất kết nối khi lưu. Kiểm tra mạng rồi gạt lại.'
            : failure.kind === 'auth'
              ? 'Phiên đã hết hạn hoặc tài khoản không có quyền sửa quán.'
              : 'Chưa xác nhận được thay đổi. Xem lại công tắc rồi thử lại.'}
        </AppText>
      )}
    </Card>
  );
}

function statusText(isOpen: boolean | undefined, saving: boolean) {
  if (saving) return 'Đang lưu…';
  if (isOpen === undefined) return 'Chưa có trạng thái';
  return isOpen ? 'Đang nhận đơn mới' : 'Tạm đóng. Đơn đã đặt vẫn xử lý bình thường.';
}

const s = StyleSheet.create({
  card: { paddingHorizontal: 15, paddingVertical: 13, gap: space.sm, minHeight: 76 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  text: { flex: 1, gap: space.xs },
  toggle: { minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' },
});
