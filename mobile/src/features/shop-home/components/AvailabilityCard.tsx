import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { colors, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Card } from '../../../shared/ui/Card';
import type { ShopOrderAccount } from '../../shop-orders/api/orders';
import { shopAvailabilityMutation } from '../availability';

type Props = { account: ShopOrderAccount; isOpen: boolean | undefined; compact?: boolean };

/** Công tắc nhận đơn mới. `isOpen` là undefined khi chưa biết trạng thái trên server. */
export function AvailabilityCard({ account, isOpen, compact = false }: Props) {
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
    <Card style={[s.card, compact && s.compact]}>
      <View style={s.row}>
        <View style={s.text}>
          <AppText variant={compact ? 'bodyStrong' : 'section'}>Nhận đơn</AppText>
          <AppText
            variant="caption"
            color={isOpen && !mutation.isPending ? colors.success : colors.muted}
            accessibilityLiveRegion="polite"
            numberOfLines={compact ? 1 : undefined}
          >
            {statusText(isOpen, mutation.isPending, compact)}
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
        <AppText variant="caption" color={colors.danger} accessibilityLiveRegion="polite">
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

function statusText(isOpen: boolean | undefined, saving: boolean, compact: boolean) {
  if (saving) return 'Đang lưu…';
  if (isOpen === undefined) return 'Đang tải…';
  if (compact) return isOpen ? 'Đang mở' : 'Tạm đóng';
  return isOpen ? 'Đang nhận đơn mới' : 'Tạm đóng. Đơn đã đặt vẫn xử lý bình thường.';
}

const s = StyleSheet.create({
  card: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm, minHeight: 72 },
  compact: { flex: 1.3, minHeight: 84, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  text: { flex: 1, gap: 2 },
  toggle: { minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' },
});
