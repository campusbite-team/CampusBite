import type { DraftFiles } from './draft';

/** Bản web chỉ để dev: giữ trong localStorage của trình duyệt. */
export const draftFiles: DraftFiles = {
  read: (name) => localStorage.getItem(name),
  write: (name, value) => localStorage.setItem(name, value),
  remove: (name) => localStorage.removeItem(name),
};
