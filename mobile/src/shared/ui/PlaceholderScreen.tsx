import { StyleSheet, View } from 'react-native';
import { space } from '../theme';
import type { IconName } from './Icon';
import { Screen } from './Screen';
import { ScreenHeader } from './ScreenHeader';
import { StateView } from './StateView';

type Props = { title: string; icon: IconName; emptyTitle: string; emptyDetail: string };

/** Tab đã có route nhưng tính năng làm ở issue sau; hiện trạng thái rỗng thay vì màn trắng. */
export function PlaceholderScreen({ title, icon, emptyTitle, emptyDetail }: Props) {
  return (
    <Screen>
      <ScreenHeader title={title} />
      <View style={s.body}>
        <StateView state="empty" icon={icon} title={emptyTitle} detail={emptyDetail} />
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({ body: { flex: 1, justifyContent: 'center', padding: space.screen } });
