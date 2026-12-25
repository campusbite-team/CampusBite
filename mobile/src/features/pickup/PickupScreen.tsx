import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  Animated,
  FlatList,
  PanResponder,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { screenState } from '../../shared/api/queryState';
import { colors, radius, space, touchTarget } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { Card } from '../../shared/ui/Card';
import { Icon } from '../../shared/ui/Icon';
import { StateView } from '../../shared/ui/StateView';
import { usePickupSelection } from '../../stores/pickup';
import { usePickupPoints } from './usePickupPoints';

/** S16 · Chọn điểm nhận: tấm trượt đáy hỗ trợ vuốt xuống để đóng. */
export default function PickupScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const query = usePickupPoints();
  const { selectedId, select } = usePickupSelection();
  const state = screenState(query);
  const slide = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    dragY.setValue(0);
    Animated.spring(slide, {
      toValue: 1,
      damping: 24,
      stiffness: 240,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [slide, dragY]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderMove: (_, gesture) => {
        dragY.setValue(Math.max(0, gesture.dy));
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dy > 90 || gesture.vy > 0.6) {
          Animated.timing(dragY, {
            toValue: 420,
            duration: 180,
            useNativeDriver: true,
          }).start(() => closeRef.current());
        } else {
          Animated.spring(dragY, {
            toValue: 0,
            damping: 22,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(dragY, {
          toValue: 0,
          damping: 22,
          stiffness: 260,
          useNativeDriver: true,
        }).start();
      },
    }),
  ).current;

  const entranceY = slide.interpolate({ inputRange: [0, 1], outputRange: [280, 0] });
  const translateY = Animated.add(entranceY, dragY);

  return (
    <View style={s.backdrop}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đóng chọn điểm nhận"
        onPress={close}
        style={s.scrim}
      />
      <Animated.View accessibilityViewIsModal style={[s.sheet, { transform: [{ translateY }] }]}>
        <View {...panResponder.panHandlers}>
          <View style={s.handleWrap}>
            <View style={s.handle} />
          </View>
          <View style={s.header}>
            <View style={s.flex}>
              <AppText variant="title" accessibilityRole="header">
                Chọn điểm nhận
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                Quán giao tới cổng hoặc sảnh gần bạn
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              hitSlop={8}
              onPress={close}
              style={({ pressed }) => [s.closeBtn, pressed && s.pressed]}
            >
              <Icon name="x" size={20} color={colors.muted} />
            </Pressable>
          </View>
        </View>

        <FlatList
          data={state.kind === 'ready' ? state.data : []}
          keyExtractor={(point) => point.id}
          contentContainerStyle={[s.content, { paddingBottom: Math.max(bottom, space.lg) }]}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching}
              onRefresh={() => void query.refetch()}
              tintColor={colors.brand}
              colors={[colors.brand]}
            />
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
              <Card
                onPress={() => {
                  select(item.id);
                  close();
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[s.row, selected && s.selected]}
              >
                <View style={[s.pinBox, selected && s.pinBoxActive]}>
                  <Icon name="pin" size={18} color={selected ? colors.onBrand : colors.brand} />
                </View>
                <AppText variant="bodyStrong" style={s.flex}>
                  {item.name}
                </AppText>
                <View style={[s.radio, selected && s.radioOn]}>
                  {selected && <View style={s.dot} />}
                </View>
              </Card>
            );
          }}
        />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.ink, opacity: 0.42 },
  sheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 520,
    maxHeight: '78%',
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  handleWrap: { alignItems: 'center', paddingTop: space.sm + 2, paddingBottom: space.xs },
  handle: { width: 36, height: 4, borderRadius: radius.pill, backgroundColor: colors.border },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.screen,
    paddingBottom: space.md,
    gap: space.sm,
  },
  flex: { flex: 1 },
  closeBtn: {
    width: touchTarget,
    height: touchTarget,
    marginRight: -12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
  },
  pressed: { opacity: 0.6 },
  content: { paddingHorizontal: space.screen, gap: space.sm },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  selected: { borderColor: colors.brand, borderWidth: 1.5 },
  pinBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBoxActive: { backgroundColor: colors.brand },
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
