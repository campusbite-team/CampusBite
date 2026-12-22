import type { ExpoConfig } from 'expo/config';

const googleServicesFile = process.env.GOOGLE_SERVICES_JSON;
const config: ExpoConfig = {
  name: 'CampusBite',
  slug: 'campusbite',
  version: '0.1.0',
  scheme: 'campusbite',
  extra: {
    // Only the configured EAS production profile may emit production events.
    analyticsTraffic: !googleServicesFile
      ? 'off'
      : process.env.EAS_BUILD_PROFILE === 'production'
        ? 'production'
        : 'test',
  },
  android: { package: 'vn.campusbite.app', googleServicesFile },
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
