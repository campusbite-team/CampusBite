import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { anonymousId, metrics, type Sink } from './metrics';

const config = Constants.expoConfig;
const mode = config?.extra?.analyticsTraffic;
const production = mode === 'production' && !__DEV__;
const enabled = mode === 'test' || production;

async function connect() {
  const { getAnalytics, logEvent, setAnalyticsCollectionEnabled } =
    await import('@react-native-firebase/analytics');
  const analytics = getAnalytics();
  await setAnalyticsCollectionEnabled(analytics, true);
  const send: Sink = ({ name, ...params }) => logEvent(analytics, name, params);
  return send;
}
let connection: ReturnType<typeof connect> | undefined;
const send: Sink = async (event) => {
  if (!enabled) return;
  connection ??= connect().catch((error) => {
    connection = undefined;
    throw error;
  });
  const publish = await connection;
  await publish(event);
};

export const measurement = metrics(
  { traffic: production ? 'production' : 'test', build_version: config?.version ?? 'unknown' },
  send,
  () => anonymousId(randomUUID()),
);
