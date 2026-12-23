import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { colors, radius, space } from '../../shared/theme';
import { AppText } from '../../shared/ui/AppText';
import { FormScroll } from '../../shared/ui/form';
import { Icon } from '../../shared/ui/Icon';
import { Screen } from '../../shared/ui/Screen';
import { ScreenHeader } from '../../shared/ui/ScreenHeader';

const student = require('../../../assets/images/role-student.png');
const shop = require('../../../assets/images/role-shop.png');

/** Chọn vai trước khi mở biểu mẫu; mỗi lựa chọn dẫn tới một route riêng. */
export default function RegisterRoleScreen() {
  return (
    <Screen edges={['top', 'bottom']}>
      <ScreenHeader title="Tạo tài khoản" onBack={() => router.dismissTo('/login')} />
      <FormScroll>
        <View style={s.intro}>
          <AppText variant="heading" accessibilityRole="header">
            Bạn là ai?
          </AppText>
          <AppText color={colors.muted}>Chọn loại tài khoản phù hợp với bạn.</AppText>
        </View>
        <View style={s.options}>
          <RoleOption
            title="Sinh viên"
            description="Đặt món và nhận tại điểm hẹn."
            image={student}
            href="/register/student"
          />
          <RoleOption
            title="Quán ăn"
            description="Thêm món và nhận đơn từ sinh viên."
            image={shop}
            href="/register/shop"
          />
        </View>
      </FormScroll>
    </Screen>
  );
}

type RoleOptionProps = {
  title: string;
  description: string;
  image: ImageSourcePropType;
  href: '/register/student' | '/register/shop';
};

function RoleOption({ title, description, image, href }: RoleOptionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={`Mở biểu mẫu đăng ký ${title.toLowerCase()}`}
      onPress={() => router.navigate(href)}
      style={({ pressed }) => [s.option, pressed && s.pressed]}
    >
      <Image
        source={image}
        resizeMode="contain"
        accessible={false}
        importantForAccessibility="no"
        style={s.image}
      />
      <View style={s.copy}>
        <AppText variant="title">{title}</AppText>
        <AppText color={colors.muted}>{description}</AppText>
      </View>
      <Icon name="chevronRight" size={20} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  intro: { gap: space.sm, paddingTop: space.lg },
  options: { gap: space.lg },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    minHeight: 156,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  pressed: { borderColor: colors.brand, backgroundColor: colors.cream },
  image: { width: 104, height: 128 },
  copy: { flex: 1, gap: space.xs },
});
