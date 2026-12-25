import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Switch, View } from 'react-native';
import { classifyError } from '../../../shared/api/errors';
import { formatVnd } from '../../../shared/format';
import { colors, radius, space, touchTarget } from '../../../shared/theme';
import { AppText } from '../../../shared/ui/AppText';
import { Button } from '../../../shared/ui/Button';
import { Card } from '../../../shared/ui/Card';
import { Icon } from '../../../shared/ui/Icon';
import { dishAvailabilityMutation, type ShopMenuKey } from '../api/shopMenu';
import type { MenuDish } from '../model';

export function MenuDishCard({ dish, queryKey }: { dish: MenuDish; queryKey: ShopMenuKey }) {
  const router = useRouter();
  const client = useQueryClient();
  const mutation = useMutation(dishAvailabilityMutation(client, queryKey));
  const saving = useRef(false);
  const [failedImage, setFailedImage] = useState<string>();
  const failure = mutation.isError ? classifyError(mutation.error) : undefined;
  const canRetry = failure && failure.kind !== 'auth' && failure.kind !== 'config';
  const attemptedAvailability = mutation.variables?.isAvailable;

  function save(isAvailable: boolean) {
    if (saving.current) return;
    saving.current = true;
    mutation.mutate(
      { dishId: dish.id, isAvailable },
      {
        onSettled: () => {
          saving.current = false;
        },
      },
    );
  }

  return (
    <Card style={s.card}>
      <View style={s.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sửa món ${dish.name}`}
          android_ripple={{ color: 'rgba(66,91,154,0.08)' }}
          onPress={() => router.navigate({ pathname: '/shop-dish', params: { id: dish.id } })}
          style={({ pressed }) => [s.edit, pressed && s.pressed]}
        >
          <View style={s.thumbnail}>
            {failedImage === dish.imageUrl ? (
              <Icon name="menu" size={22} />
            ) : (
              <Image
                style={s.image}
                source={{ uri: dish.imageUrl }}
                onError={() => setFailedImage(dish.imageUrl)}
                accessibilityIgnoresInvertColors
              />
            )}
          </View>
          <View style={s.details}>
            <AppText variant="section" numberOfLines={2}>
              {dish.name}
            </AppText>
            <AppText variant="bodyStrong" color={colors.brand}>
              {formatVnd(dish.price)}
            </AppText>
            {dish.isHidden && (
              <View style={s.hiddenPill}>
                <AppText variant="captionStrong" color={colors.muted}>
                  Đang ẩn
                </AppText>
              </View>
            )}
          </View>
        </Pressable>
        <View style={s.control}>
          <View style={s.toggle}>
            <Switch
              accessibilityLabel={`Còn món: ${dish.name}`}
              accessibilityState={{ busy: mutation.isPending }}
              disabled={mutation.isPending}
              hitSlop={space.sm}
              value={dish.isAvailable}
              onValueChange={save}
              trackColor={{ false: colors.border, true: colors.success }}
              thumbColor={colors.card}
            />
          </View>
          <AppText
            variant="captionStrong"
            color={dish.isAvailable ? colors.success : colors.warning}
            accessibilityLiveRegion="polite"
          >
            {mutation.isPending ? 'Đang lưu…' : dish.isAvailable ? 'Còn món' : 'Hết món'}
          </AppText>
        </View>
      </View>
      {failure && (
        <View style={s.error} accessibilityLiveRegion="polite">
          <AppText color={colors.danger}>
            {failure.kind === 'offline'
              ? 'Mất kết nối khi lưu. Kiểm tra mạng rồi thử lại.'
              : failure.kind === 'auth'
                ? 'Phiên đã hết hạn hoặc tài khoản không có quyền sửa món.'
                : 'Chưa xác nhận được trạng thái món.'}
          </AppText>
          {canRetry && attemptedAvailability !== undefined && (
            <Button
              label="Thử lại"
              variant="secondary"
              size="sm"
              style={s.retry}
              onPress={() => save(attemptedAvailability)}
            />
          )}
        </View>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  card: { padding: space.md, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  edit: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  pressed: { opacity: 0.7 },
  thumbnail: {
    width: 60,
    height: 60,
    overflow: 'hidden',
    borderRadius: radius.chip,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  details: { flex: 1, gap: 2 },
  hiddenPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.subtle,
    marginTop: 2,
  },
  control: { alignItems: 'center', minWidth: 64 },
  toggle: { minWidth: touchTarget, minHeight: touchTarget, justifyContent: 'center' },
  error: { gap: space.sm },
  retry: { alignSelf: 'flex-start' },
});
