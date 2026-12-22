import { isAxiosError } from 'axios';
import { z } from 'zod';
import { classifyError, type ApiFailure } from '../../shared/api/errors';
import type { CheckoutBody, OrderAttempt } from '../../stores/attempt';
import { orderSchema, type Order } from '../orders/model';

/** Schema Quote của POST /orders/preview trong docs/api/openapi.yaml. */
export const quoteSchema = z.object({
  restaurantId: z.uuid(),
  pickupPoint: z.object({ id: z.uuid(), name: z.string() }),
  items: z
    .array(
      z.object({
        dishId: z.uuid(),
        name: z.string(),
        unitPrice: z.number().int().min(0),
        quantity: z.number().int().min(1),
        note: z.string().optional(),
      }),
    )
    .min(1),
  subtotal: z.number().int().min(0),
  deliveryFee: z.number().int().min(0),
  total: z.number().int().min(0),
});
export type Quote = z.infer<typeof quoteSchema>;

export type Intent = Omit<CheckoutBody, 'expectedTotal'>;

/**
 * Cùng một yêu cầu đặt đơn hay đã sửa. Không so tổng tiền: quán đổi giá sau khi gửi thì vẫn phải
 * gửi lại yêu cầu cũ để biết đơn đã được tạo chưa, không được tạo khoá mới.
 */
export function sameIntent(a: Intent, b: Intent) {
  const shape = ({ restaurantId, pickupPointId, paymentMethod, note, items }: Intent) =>
    JSON.stringify([
      restaurantId,
      pickupPointId,
      paymentMethod,
      note ?? null,
      items.map((line) => [line.dishId, line.quantity, line.note ?? null]),
    ]);
  return shape(a) === shape(b);
}

const errorBody = z.object({
  code: z.string().min(1),
  dishIds: z.array(z.string()).optional(),
  currentTotal: z.number().int().optional(),
  errors: z.array(z.object({ field: z.string() })).optional(),
});

/** Server đã trả lời rõ: chưa có đơn nào được tạo từ yêu cầu này. */
export type Rejection = {
  code: string;
  dishIds: string[];
  currentTotal?: number;
  fields: string[];
};

/** `items` để đổi lỗi dạng `items.1.dishId` (món đã bị xoá khỏi quán) thành id món. */
export function readRejection(error: unknown, items: Intent['items']): Rejection | null {
  if (!isAxiosError(error) || ![400, 404, 409].includes(error.response?.status ?? 0)) return null;
  const body = errorBody.safeParse(error.response?.data);
  if (!body.success) return null;
  const fields = body.data.errors?.map(({ field }) => field) ?? [];
  const missing = fields.flatMap((field) => {
    const index = /^items\.(\d+)\.dishId$/.exec(field)?.[1];
    return index === undefined ? [] : (items[Number(index)]?.dishId ?? []);
  });
  return {
    code: body.data.code,
    dishIds: [...(body.data.dishIds ?? []), ...missing],
    currentTotal: body.data.currentTotal,
    fields,
  };
}

export type Outcome =
  | { kind: 'placed'; order: Order }
  | { kind: 'rejected'; rejection: Rejection }
  /** Mất phản hồi, server lỗi, phiên hết hạn...: đơn có thể đã được tạo nên phải giữ khoá. */
  | { kind: 'unknown'; failure: ApiFailure };

type Submit = (
  body: CheckoutBody,
  config: { headers: Record<string, string> },
) => Promise<{ data: unknown }>;

export async function sendAttempt({ key, body }: OrderAttempt, submit: Submit): Promise<Outcome> {
  try {
    const { data } = await submit(body, { headers: { 'Idempotency-Key': key } });
    return { kind: 'placed', order: orderSchema.parse(data) };
  } catch (error) {
    const rejection = readRejection(error, body.items);
    return rejection
      ? { kind: 'rejected', rejection }
      : { kind: 'unknown', failure: classifyError(error) };
  }
}

/**
 * Báo giá kiểm tra lại quán, điểm nhận và liên hệ như lúc đặt, nên tải được báo giá mới là các lỗi đó
 * đã hết. Riêng tổng tiền đổi thì người dùng phải đọc và xác nhận, còn khoá trùng thì phải xem lại đơn.
 */
export function clearedByQuote({ code }: Rejection) {
  return code !== 'TOTAL_CHANGED' && code !== 'KEY_REUSED';
}

/** Câu báo theo `code`, không dựa vào message của server. */
export function rejectionMessage({ code, dishIds, fields }: Rejection): {
  title: string;
  detail: string;
} {
  if (dishIds.length > 0 || code === 'DISH_UNAVAILABLE')
    return { title: 'Có món vừa hết', detail: 'Sửa giỏ để đặt các món còn lại.' };
  if (code === 'TOTAL_CHANGED')
    return {
      title: 'Tổng tiền vừa thay đổi',
      detail: 'Quán vừa đổi giá hoặc phí giao. Xem lại tổng mới rồi bấm đặt đơn.',
    };
  if (code === 'SHOP_CLOSED')
    return {
      title: 'Quán đang tạm đóng',
      detail: 'Giỏ vẫn được giữ. Bạn đặt được khi quán mở lại.',
    };
  if (code === 'NOT_FOUND')
    return { title: 'Quán không còn trên CampusBite', detail: 'Chọn quán khác để đặt món.' };
  if (code === 'KEY_REUSED')
    return {
      title: 'Yêu cầu này đã tạo một đơn khác',
      detail: 'Kiểm tra mục Đơn hàng trước khi đặt lại để tránh đặt trùng.',
    };
  if (fields.includes('pickupPointId'))
    return { title: 'Điểm nhận không còn phục vụ', detail: 'Chọn điểm nhận khác để đặt đơn.' };
  if (fields.some((field) => field.startsWith('customer.')))
    return {
      title: 'Liên hệ trong hồ sơ chưa hợp lệ',
      detail: 'Kiểm tra tên và số điện thoại của tài khoản trước khi đặt.',
    };
  return { title: 'Chưa đặt được đơn', detail: 'Kiểm tra lại giỏ hàng rồi thử lại.' };
}
