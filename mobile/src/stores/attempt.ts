import { z } from 'zod';
import { create } from 'zustand';

/** Body của POST /orders theo schema Checkout trong docs/api/openapi.yaml. */
export const checkoutBody = z.object({
  restaurantId: z.uuid(),
  pickupPointId: z.uuid(),
  items: z
    .array(
      z.object({
        dishId: z.uuid(),
        quantity: z.number().int().min(1),
        note: z.string().min(1).optional(),
      }),
    )
    .min(1),
  paymentMethod: z.enum(['COD', 'QR']),
  note: z.string().min(1).optional(),
  expectedTotal: z.number().int().min(0),
});
export type CheckoutBody = z.infer<typeof checkoutBody>;
export type PaymentMethod = CheckoutBody['paymentMethod'];

export const orderAttempt = z.object({
  /** Idempotency-Key. Gửi lại cùng khoá và cùng body thì server trả về đúng đơn đã tạo. */
  key: z.uuid(),
  body: checkoutBody,
  /** Mã ẩn danh của lượt thanh toán để đo tỷ lệ đặt món (#32), không phải mã đơn. */
  reference: z.string().optional(),
});
export type OrderAttempt = z.infer<typeof orderAttempt>;

type AttemptState = {
  /** Yêu cầu đặt đơn đã gửi mà chưa biết kết quả. Lưu theo tài khoản cùng giỏ (stores/draft.ts). */
  attempt: OrderAttempt | null;
  setAttempt: (attempt: OrderAttempt | null) => void;
};
export const useOrderAttempt = create<AttemptState>((set) => ({
  attempt: null,
  setAttempt: (attempt) => set({ attempt }),
}));
