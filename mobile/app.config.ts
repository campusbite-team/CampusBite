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
  },
  android: {
    package: 'vn.campusbite.app',
    versionCode: Number(process.env.ANDROID_VERSION_CODE ?? 1),
    googleServicesFile,
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    ['expo-notifications', { defaultChannel: 'orders' }],
    ...(googleServicesFile
      ? ['@react-native-firebase/app', '@react-native-firebase/crashlytics']
      : []),
  ],
};
export default config;
