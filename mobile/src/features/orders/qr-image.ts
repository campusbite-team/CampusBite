import { randomUUID } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import type Svg from 'react-native-svg';

export type QrExportAction = 'save' | 'share';

export async function exportOrderQr(svg: Svg, action: QrExportAction, isCurrent: () => boolean) {
  const base64 = await new Promise<string>((resolve) => svg.toDataURL(resolve));
  if (!base64) throw new Error('Empty QR image');
  if (!isCurrent()) return false;

  const cache = new Directory(Paths.cache, 'order-qr');
  cache.create({ idempotent: true });
  // The receiving app may open the PNG after the share sheet closes.
  const expiresBefore = Date.now() - 24 * 60 * 60 * 1000;
  for (const entry of cache.list()) {
    if (entry instanceof File && (entry.modificationTime ?? Infinity) < expiresBefore) {
      entry.delete();
    }
  }

  const file = new File(cache, `campusbite-qr-thu-${randomUUID()}.png`);
  let shared = false;
  try {
    file.create();
    file.write(base64, { encoding: 'base64' });
    if (action === 'save') {
      const { requestPermissionsAsync, saveToLibraryAsync } = await import('expo-media-library');
      if (!isCurrent()) return false;
      if (Platform.OS === 'android' && Platform.Version < 33) {
        const permission = await requestPermissionsAsync(true, []);
        if (!permission.granted) throw new Error('Photo save permission denied');
      }
      if (!isCurrent()) return false;
      await saveToLibraryAsync(file.uri);
    } else {
      const { isAvailableAsync, shareAsync } = await import('expo-sharing');
      if (!(await isAvailableAsync())) throw new Error('Sharing is unavailable');
      if (!isCurrent()) return false;
      await shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
      shared = true;
    }
    return true;
  } finally {
    if (!shared && file.exists) file.delete();
  }
}
