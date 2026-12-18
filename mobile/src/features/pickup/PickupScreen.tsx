import { useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { screenState } from '../../shared/api/queryState';
import { colors, radius, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Icon } from '../../shared/ui/Icon';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';
import { StateView } from '../../shared/ui/StateView';
import { usePickupSelection } from '../../stores/pickup';
import { usePickupPoints } from './usePickupPoints';

/** S16 · Chọn điểm nhận. */
export default function PickupScreen() {
  const router = useRouter();
  const query = usePickupPoints();
  const { selectedId, select } = usePickupSelection();
  const state = screenState(query);
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader
        title="Chọn điểm nhận"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      <FlatList
        data={state.kind === 'ready' ? state.data : []}
        keyExtractor={(point) => point.id}
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
        ListHeaderComponent={
          <AppText color={colors.muted}>
            Quán giao tới điểm bạn chọn. Chọn cổng hoặc sảnh gần bạn.
          </AppText>
        }
        ListEmptyComponent={
          state.kind === 'loading' ? (
            <StateView state="loading" />
          ) : state.kind === 'failure' ? (
            <StateView
              state="failure"
              failure={state.failure}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <StateView state="empty" icon="pin" title="Chưa có điểm nhận nào" />
          )
        }
        renderItem={({ item }) => {
          const selected = item.id === selectedId;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                select(item.id);
                if (router.canGoBack()) router.back();
              }}
              style={[s.row, selected && s.selected]}
            >
              <Icon name="pin" color={selected ? colors.brand : colors.muted} />
              <AppText variant="bodyStrong" style={s.name}>
                {item.name}
              </AppText>
              <View style={[s.radio, selected && s.radioOn]}>
                {selected && <View style={s.dot} />}
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: space.screen, paddingBottom: space.xl, gap: space.md },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  selected: { borderColor: colors.brand, borderWidth: 2, paddingHorizontal: space.lg - 1 },
  name: { flex: 1 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.brand },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brand },
});
