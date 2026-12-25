import { Stack } from 'expo-router';
import { colors } from '../../src/shared/theme';

export const unstable_settings = { initialRouteName: 'index' };

export default function RegisterLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}
    />
  );
}
