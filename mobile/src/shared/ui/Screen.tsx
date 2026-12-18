import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors } from '../theme';

type Props = { children: ReactNode; edges?: Edge[] };

/**
 * Nền màn hình. Màn trong tab chỉ chừa vùng trên (thanh tab đã xử lý vùng dưới);
 * màn đứng riêng truyền `edges={['top', 'bottom']}`.
 */
export function Screen({ children, edges = ['top'] }: Props) {
  return (
    <SafeAreaView edges={edges} style={s.page}>
      {children}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({ page: { flex: 1, backgroundColor: colors.canvas } });
