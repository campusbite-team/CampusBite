import { File, Paths } from 'expo-file-system';
import type { DraftFiles } from './draft';

const at = (name: string) => new File(Paths.document, name);

/** Thư mục riêng của app. Đọc ghi đồng bộ nên lần sửa cuối đã nằm trên máy khi app xuống nền. */
export const draftFiles: DraftFiles = {
  read: (name) => {
    const file = at(name);
    return file.exists ? file.textSync() : null;
  },
  write: (name, value) => at(name).write(value),
  remove: (name) => {
    const file = at(name);
    if (file.exists) file.delete();
  },
};
