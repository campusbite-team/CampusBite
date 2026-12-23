import { useCallback } from 'react';
import { MAX_LINES, useCart, type AddInput } from '../../stores/cart';
import { confirmAction, notify } from '../../shared/ui/dialog';

/**
 * Thêm món vào giỏ và xử lý các trường hợp bị từ chối.
 * Trả về true khi món đã vào giỏ để màn hình biết có nên quay lại hay không.
 */
export function useAddToCart() {
  const add = useCart((state) => state.add);
  return useCallback(
    async (input: AddInput) => {
      const result = add(input);
      if (result.ok) return true;
      switch (result.reason) {
        case 'other-shop': {
          const current = useCart.getState().shop?.name ?? 'quán khác';
          const agreed = await confirmAction({
            title: 'Bắt đầu giỏ mới?',
            message: `Giỏ đang có món của ${current}. Mỗi đơn chỉ đặt ở một quán, nên thêm món này sẽ xóa giỏ cũ.`,
            confirm: 'Xóa giỏ cũ và thêm',
            cancel: 'Giữ giỏ cũ',
          });
          return agreed && add(input, { replace: true }).ok;
        }
        case 'full':
          notify('Giỏ đã đủ món', `Mỗi đơn có tối đa ${MAX_LINES} món khác nhau.`);
          return false;
        case 'closed':
          notify('Quán đang tạm đóng', 'Quán chưa nhận đơn lúc này. Vui lòng quay lại sau.');
          return false;
        case 'unavailable':
          notify('Món đã hết', 'Món này vừa hết. Bạn chọn món khác nhé.');
          return false;
      }
    },
    [add],
  );
}
