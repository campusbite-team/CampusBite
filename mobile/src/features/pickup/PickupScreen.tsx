import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../shared/theme';
import { usePickupSelection } from '../../stores/pickup';
import { usePickupPoints } from './usePickupPoints';

export default function PickupScreen() {
  const { data, isPending, isError, isFetching, refetch } = usePickupPoints();
  const { selectedId, select } = usePickupSelection();
  const current = data?.find((point) => point.id === selectedId);
  return (
    <SafeAreaView style={s.page}>
      <FlatList
        data={data}
        keyExtractor={(point) => point.id}
        contentContainerStyle={s.content}
        onRefresh={() => void refetch()}
        refreshing={isFetching && !isPending}
        ListHeaderComponent={
          <View style={s.header}>
            <Text style={s.brand}>CampusBite</Text>
            <Text accessibilityRole="header" style={s.title}>
              Bạn nhận món ở đâu?
            </Text>
            <Text style={s.detail}>
              {current ? `Điểm nhận đã chọn: ${current.name}` : 'Chọn cổng hoặc sảnh gần bạn.'}
            </Text>
            {isError && (
              <Text accessibilityRole="alert" style={s.detail}>
                Không tải được điểm nhận. Kiểm tra kết nối rồi thử lại.
              </Text>
            )}
            {(isError || data?.length === 0) && (
              <Pressable accessibilityRole="button" onPress={() => void refetch()} style={s.button}>
                <Text style={s.buttonLabel}>{isError ? 'Thử lại' : 'Tải lại'}</Text>
              </Pressable>
            )}
          </View>
        }
        ListEmptyComponent={
          isPending ? (
            <ActivityIndicator color={colors.brand} />
          ) : isError ? null : (
            <Text style={s.detail}>Chưa có điểm nhận nào.</Text>
          )
        }
        renderItem={({ item }) => {
          const selected = item.id === selectedId;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => select(item.id)}
              style={[s.row, selected && s.selected]}
            >
              <Text style={s.name}>{item.name}</Text>
              <View style={[s.radio, selected && s.checked]} />
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, gap: 12 },
  header: { gap: 12, marginBottom: 12 },
  brand: { color: colors.brand, fontSize: 20, fontWeight: '700', marginBottom: 20 },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  detail: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  row: {
    borderRadius: 15,
    padding: 18,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selected: { borderColor: colors.brand },
  name: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  radio: { height: 20, width: 20, borderWidth: 2, borderRadius: 10, borderColor: colors.brand },
  checked: { backgroundColor: colors.brand },
  button: { backgroundColor: colors.brand, padding: 14, borderRadius: 15, alignItems: 'center' },
  buttonLabel: { fontWeight: '700', color: colors.surface, fontSize: 16 },
});
