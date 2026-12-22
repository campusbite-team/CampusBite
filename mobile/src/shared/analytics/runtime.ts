import { anonymousId, metrics } from './metrics';

// Firebase is Android-only in CampusBite. Node tests inject their own collector.
export const measurement = metrics(
  { traffic: 'test', build_version: 'local' },
  () => {},
  () => anonymousId(globalThis.crypto.randomUUID()),
);
