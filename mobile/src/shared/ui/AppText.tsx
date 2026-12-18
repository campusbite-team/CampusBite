import { Text, type TextProps } from 'react-native';
import { colors, type TypeVariant, type as typeScale } from '../theme';

type Props = TextProps & { variant?: TypeVariant; color?: string };

export function AppText({ variant = 'body', color = colors.ink, style, ...rest }: Props) {
  return <Text {...rest} style={[typeScale[variant], { color }, style]} />;
}
