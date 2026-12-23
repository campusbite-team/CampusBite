import { confirmAction } from '../../shared/ui/dialog';
import { auth } from './session';

/**
 * Nút đăng xuất, thay cho nút đổi vai ở S15 (và H01) trong Figma. Mỗi tài khoản chỉ có một vai, nên đổi vai là đăng xuất
 * rồi đăng nhập tài khoản khác (#23, mô tả POST /auth/login trong contract). Hỏi trước vì giỏ hàng
 * bị xoá; điểm nhận mặc định được giữ cho lần đăng nhập sau (stores/draft.ts).
 */
export async function confirmSignOut() {
  const ok = await confirmAction({
    title: 'Đăng xuất?',
    message: 'Giỏ hàng trên máy này sẽ bị xóa. Bạn cần đăng nhập lại để dùng tiếp.',
    confirm: 'Đăng xuất',
  });
  if (ok) await auth.signOut();
}
