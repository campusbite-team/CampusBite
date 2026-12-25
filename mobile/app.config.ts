import type { ExpoConfig } from 'expo/config';
import { version } from './package.json';

const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
const config: ExpoConfig = {
  name: 'CampusBite',
  slug: 'campusbite',
  version,
  scheme: 'campusbite',
  icon: './assets/brand/icon.png',
  splash: {
    image: './assets/brand/splash-logo.png',
    resizeMode: 'contain',
    backgroundColor: '#FFF6DC',
  },
  ios: {
    icon: './assets/brand/icon.png',
  },
  extra: {
    // Commit của bản build trong CI, để đối chiếu APK với mã nguồn.
    revision: process.env.APP_REVISION ?? 'local',
    // Only the configured EAS production profile may emit production events.
    analyticsTraffic: !googleServicesFile
      ? 'off'
      : process.env.EAS_BUILD_PROFILE === 'production'
        ? 'production'
        : 'test',
    // Mã công khai của dự án @campusbite-team/campusbite, cần để lấy Expo push token.
    eas: { projectId: 'f68a60d6-0505-4fc6-84c4-0136b423e651' },
  },
  android: {
    package: 'vn.campusbite.app',
    versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
    googleServicesFile,
    icon: './assets/brand/icon.png',
    adaptiveIcon: {
      foregroundImage: './assets/brand/adaptive-foreground.png',
      backgroundImage: './assets/brand/adaptive-background.png',
      backgroundColor: '#FFF6DC',
      monochromeImage: './assets/brand/adaptive-monochrome.png',
    },
    blockedPermissions: [
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
    ],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-media-library',
      { granularPermissions: [], savePhotosPermission: 'Cho phép CampusBite lưu ảnh mã QR.' },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/brand/notification-icon.png',
        color: '#425B9A',
        defaultChannel: 'orders',
      },
    ],
    ...(googleServicesFile
      ? ['@react-native-firebase/app', '@react-native-firebase/crashlytics']
      : []),
  ],
};
export default config;
