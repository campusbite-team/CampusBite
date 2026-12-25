import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { colors } from '../theme';

// Figma dùng bộ Lucide; Feather là bộ gốc của Lucide nên nét gần giống nhất mà không cần SVG native.
const feather = {
  home: 'home',
  orders: 'clipboard',
  user: 'user',
  pin: 'map-pin',
  chevronDown: 'chevron-down',
  chevronRight: 'chevron-right',
  search: 'search',
  offline: 'wifi-off',
  back: 'arrow-left',
  alert: 'alert-circle',
  report: 'bar-chart-2',
  retry: 'refresh-cw',
  inbox: 'inbox',
  lock: 'lock',
  plus: 'plus',
  minus: 'minus',
  cart: 'shopping-bag',
  eye: 'eye',
  eyeOff: 'eye-off',
  logout: 'log-out',
  bell: 'bell',
  x: 'x',
  trash: 'trash-2',
  copy: 'copy',
  share: 'share-2',
  download: 'download',
  check: 'check',
  phone: 'phone',
  edit: 'edit-2',
  clock: 'clock',
  settings: 'settings',
} as const;
const community = { store: 'storefront-outline', menu: 'silverware-fork-knife' } as const;

export type IconName = keyof typeof feather | keyof typeof community;

type Props = { name: IconName; size?: number; color?: string };

export function Icon({ name, size = 24, color = colors.brand }: Props) {
  if (name in community) {
    const glyph = community[name as keyof typeof community];
    return <MaterialCommunityIcons name={glyph} size={size} color={color} />;
  }
  return <Feather name={feather[name as keyof typeof feather]} size={size} color={color} />;
}
