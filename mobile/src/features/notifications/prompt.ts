import type { DraftFiles } from '../../stores/draft';
import type { DeviceState } from './device';

const nameOf = (userId: string) => `push-prompt-${userId}.json`;

/** Ghi nhớ "Để sau" theo tài khoản trên máy này, để không hỏi lại ở đơn sau. */
export function promptDismissed(files: DraftFiles, userId: string) {
  try {
    return files.read(nameOf(userId)) !== null;
  } catch {
    return false;
  }
}

export function dismissPrompt(files: DraftFiles, userId: string) {
  try {
    files.write(nameOf(userId), '{}');
  } catch {
    // Không ghi được thì chỉ ẩn trong lần xem này.
  }
}

/** Chỉ nhắc khi người dùng còn việc để làm: chưa cấp quyền, hoặc đã chặn và phải mở cài đặt. */
export function promptAction(state: DeviceState | undefined) {
  if (state === 'ask' || state === 'denied') return 'enable';
  if (state === 'blocked') return 'settings';
}
