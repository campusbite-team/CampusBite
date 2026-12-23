import type { ExpoConfig } from 'expo/config';
import { version } from './package.json';

const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
const config: ExpoConfig = {
  name: 'CampusBite',
  slug: 'campusbite',
  version,
  scheme: 'campusbite',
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
    ['expo-notifications', { defaultChannel: 'orders' }],
    ...(googleServicesFile
      ? ['@react-native-firebase/app', '@react-native-firebase/crashlytics']
      : []),
  ],
};
export default config;
