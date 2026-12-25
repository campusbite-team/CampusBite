// Token lấy từ Figma "CampusBite · Thiết kế mới" (Design System / Component Library).
// Màn hình chỉ dùng token ở đây, không ghi mã màu hoặc cỡ chữ trực tiếp.

export const colors = {
  brand: '#425B9A',
  brandSoft: '#EEF2FA',
  sky: '#76C0EC',
  skySoft: '#EAF5FC',
  pink: '#FF95A5',
  ink: '#223052',
  muted: '#5C6B90',
  disabled: '#8590AC',
  canvas: '#FFFBF2',
  cream: '#FFF6DC',
  card: '#FFFFFF',
  border: '#E3E7EF',
  hairline: '#ECEFF4',
  success: '#007A53',
  successSoft: '#E6F4EF',
  warning: '#8A4B08',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  onBrand: '#FFFFFF',
  onSky: '#2F4372',
  onPink: '#2C3A63',
  subtle: '#F4F5F7',
};

export const radius = { chip: 12, control: 14, card: 16, sheet: 24, pill: 999 };

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, screen: 16 };

/** Vùng chạm tối thiểu theo Android (dp). */
export const touchTarget = 48;

export const shadows = {
  card: {
    shadowColor: '#223052',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  bar: {
    shadowColor: '#223052',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  fab: {
    shadowColor: '#223052',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

export const fonts = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  bold: 'BeVietnamPro_700Bold',
};

// Android không tự đổi độ đậm của font nạp ngoài, nên mỗi kiểu chữ chỉ định fontFamily riêng.
export const type = {
  heading: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32 },
  title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28 },
  section: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
  button: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  bodyStrong: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 18 },
} as const;

export type TypeVariant = keyof typeof type;
