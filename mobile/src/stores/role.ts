import { create } from 'zustand';

export type Role = 'student' | 'shop';

type RoleState = { role: Role; setRole: (role: Role) => void };

/**
 * Vai trò đang xem. Tạm thời đổi bằng nút trên màn Cá nhân / Tổng quan quán để dev cả hai giao diện.
 * Khi có đăng nhập (#23), vai trò lấy từ tài khoản và bỏ nút chuyển.
 */
export const useRole = create<RoleState>((set) => ({
  role: 'student',
  setRole: (role) => set({ role }),
}));
