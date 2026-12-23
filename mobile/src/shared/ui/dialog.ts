import { create } from 'zustand';

type Content = { title: string; message: string; confirm?: string; close: string };
type Request = Content & { done: (agreed: boolean) => void };

/** Hộp thoại đang mở, do DialogHost ở gốc app hiển thị. */
export const useDialog = create<{ request: Request | null }>(() => ({ request: null }));

function open(content: Content) {
  // Mỗi lúc chỉ có một hộp thoại: mở cái mới thì cái cũ coi như không đồng ý.
  useDialog.getState().request?.done(false);
  return new Promise<boolean>((resolve) => {
    const done = (agreed: boolean) => {
      useDialog.setState({ request: null });
      resolve(agreed);
    };
    useDialog.setState({ request: { ...content, done } });
  });
}

type ConfirmOptions = { title: string; message: string; confirm: string; cancel?: string };

/** Hỏi xác nhận trước thao tác làm mất dữ liệu. Trả về true khi người dùng đồng ý. */
export function confirmAction({ cancel = 'Quay lại', ...content }: ConfirmOptions) {
  return open({ ...content, close: cancel });
}

/** Thông báo một chiều, chỉ có nút đóng. */
export function notify(title: string, message: string) {
  void open({ title, message, close: 'Đã hiểu' });
}
