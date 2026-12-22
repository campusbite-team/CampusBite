import { randomUUID } from 'expo-crypto';

// Hermes không có crypto.randomUUID.
export const randomUuid = () => randomUUID();
