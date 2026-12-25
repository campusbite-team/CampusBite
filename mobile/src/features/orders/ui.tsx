import { StyleSheet, View } from 'react-native';
import { screenState } from '../../shared/api/queryState';
import { statusLabels } from '../../shared/orderTerms';
import { colors, radius, space, touchTarget, type as scale } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { StateView } from '../../shared/ui/StateView';
import { groupOf, type Order } from './model';

export function Status({ status }: { status: Order['status'] }) {
  const active = groupOf(status) === 'active';
  const done = status === 'COMPLETED';
  return (
    <View
      style={[
        s.badge,
        {
          backgroundColor: active ? colors.skySoft : done ? colors.successSoft : colors.dangerSoft,
        },
      ]}
    >
      <AppText
        variant="captionStrong"
        color={active ? colors.onSky : done ? colors.success : colors.danger}
      >
        {statusLabels[status]}
      </AppText>
    </View>
  );
}

export function Feedback({
  query,
  retry,
}: {
  query: Parameters<typeof screenState>[0];
  retry: () => void;
}) {
  const state = screenState(query);
  if (state.kind === 'loading') return <StateView state="loading" label="Đang tải đơn hàng" />;
  if (state.kind === 'failure')
    return <StateView state="failure" failure={state.failure} onRetry={retry} />;
  if (!query.error && query.fetchStatus !== 'paused') return null;
  return (
    <Card tone="cream" style={s.card}>
      <AppText accessibilityRole="alert">
        Chưa cập nhật được. Bạn đang xem dữ liệu lần tải trước.
      </AppText>
      <Button label="Thử lại" variant="secondary" onPress={retry} />
    </Card>
  );
}

export const s = StyleSheet.create({
  content: {
    padding: space.screen,
    gap: space.md,
    flexGrow: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    flexWrap: 'wrap',
  },
  flex: { flex: 1 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  card: { padding: space.lg, gap: space.md },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
    paddingTop: space.md,
    gap: space.sm,
  },
  title: { ...scale.title, color: colors.brand },
  name: { ...scale.section, color: colors.ink },
  body: scale.body,
  caption: { ...scale.caption, color: colors.muted },
  link: { ...scale.bodyStrong, color: colors.brand },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    alignSelf: 'flex-start',
  },
  button: {
    minHeight: touchTarget,
    backgroundColor: colors.brand,
    borderRadius: radius.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  // Chiếm hết bề ngang tab: để tự co theo chữ thì Android có lúc đo thiếu và mất chữ cuối.
  tabText: { alignSelf: 'stretch', textAlign: 'center' },
  buttonText: { ...scale.bodyStrong, color: colors.onBrand },
});
