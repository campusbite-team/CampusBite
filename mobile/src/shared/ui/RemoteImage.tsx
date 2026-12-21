import { useState } from 'react';
import { Image, StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import { colors } from '../theme';
import { Icon, type IconName } from './Icon';

type Props = {
  uri: string;
  style: StyleProp<ImageStyle>;
  /** Icon hiện khi ảnh lỗi; không thay bằng ảnh món khác để tránh hiểu nhầm món. */
  fallbackIcon?: IconName;
  dimmed?: boolean;
};

/** Ảnh từ API. Link hỏng hoặc mất mạng thì hiện ô nền kem kèm icon, giữ nguyên bố cục. */
export function RemoteImage({ uri, style, fallbackIcon = 'menu', dimmed }: Props) {
  const [failedUri, setFailedUri] = useState<string>();
  if (failedUri === uri) {
    return (
      <View style={[style, s.fallback, dimmed && s.dim]} accessibilityLabel="Không tải được ảnh">
        <Icon name={fallbackIcon} size={28} color={colors.muted} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      onError={() => setFailedUri(uri)}
      style={[style, s.image, dimmed && s.dim]}
      accessibilityIgnoresInvertColors
    />
  );
}

const s = StyleSheet.create({
  image: { backgroundColor: colors.cream },
  fallback: { backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.5 },
});
