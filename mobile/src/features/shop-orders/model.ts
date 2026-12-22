import { z } from 'zod';

export const orderStatuses = [
  'PENDING',
  'PREPARING',
  'DELIVERING',
  'ARRIVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
] as const;

export const orderStatus = z.enum(orderStatuses);
export type OrderStatus = z.infer<typeof orderStatus>;
export type OrderFilter = OrderStatus | 'all';

export const statusLabels: Record<OrderStatus, string> = {
  PENDING: 'Chờ nhận',
  PREPARING: 'Đang nấu',
  DELIVERING: 'Đang giao',
  ARRIVED: 'Đã tới điểm nhận',
  COMPLETED: 'Hoàn tất',
  REJECTED: 'Đã từ chối',
  CANCELLED: 'Đã hủy',
};

export const etaOptions = [15, 20, 30] as const;
export const rejectReasons = ['Hết món', 'Quá tải', 'Đóng cửa'] as const;

export const etaMinutes = z.literal(etaOptions);
export const rejectReason = z.enum(rejectReasons);
const deliveryStatus = z.enum(['DELIVERING', 'ARRIVED', 'COMPLETED']);
export type DeliveryStatus = z.infer<typeof deliveryStatus>;

export const orderAction = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('PREPARING'), etaMinutes }),
  z.strictObject({ status: z.literal('REJECTED'), reason: rejectReason }),
  z.strictObject({ status: deliveryStatus }),
]);
export type OrderAction = z.infer<typeof orderAction>;

const dateTime = z.iso.datetime({ offset: true });
const amount = z.number().int().min(0).max(2147483647);
const phone = z.string().regex(/^0[0-9]{9}$/);
const note = z.string().min(1).max(200);

export const order = z.object({
  id: z.uuid(),
  code: z.string().min(1),
  restaurantId: z.uuid(),
  restaurantName: z.string().min(1),
  shopPhone: phone,
  customer: z.object({ name: z.string().min(1), phone }),
  pickupPoint: z.object({ id: z.uuid(), name: z.string().min(1) }),
  items: z
    .array(
      z.object({
        dishId: z.uuid(),
        name: z.string().min(1),
        quantity: z.number().int().min(1).max(20),
        unitPrice: amount,
        note: note.optional(),
      }),
    )
    .min(1),
  note: note.optional(),
  subtotal: amount,
  deliveryFee: amount,
  total: amount,
  paymentMethod: z.enum(['COD', 'QR']),
  paymentStatus: z.enum(['UNPAID', 'REPORTED', 'PAID']),
  paymentRejectionReason: note.optional(),
  status: orderStatus,
  etaAt: dateTime.optional(),
  createdAt: dateTime,
  history: z.array(z.object({ status: orderStatus, at: dateTime, reason: note.optional() })).min(1),
  version: z.number().int().positive(),
  updatedAt: dateTime,
});
export type ShopOrder = z.infer<typeof order>;

export const paymentStatusLabels: Record<ShopOrder['paymentStatus'], string> = {
  UNPAID: 'Chưa thanh toán',
  REPORTED: 'Đang kiểm tra thanh toán',
  PAID: 'Đã thanh toán',
};

export function nextDeliveryStatus({
  status,
  paymentMethod,
  paymentStatus,
}: Pick<ShopOrder, 'status' | 'paymentMethod' | 'paymentStatus'>): DeliveryStatus | undefined {
  if (status === 'PREPARING') return 'DELIVERING';
  if (status === 'DELIVERING') return 'ARRIVED';
  if (status === 'ARRIVED' && (paymentMethod === 'COD' || paymentStatus === 'PAID')) {
    return 'COMPLETED';
  }
}

export function canApplyOrderAction(order: ShopOrder, action: OrderAction) {
  if (action.status === 'PREPARING' || action.status === 'REJECTED') {
    return order.status === 'PENDING';
  }
  return nextDeliveryStatus(order) === action.status;
}

export const orderPage = z.object({
  items: z.array(order),
  nextCursor: z.string().min(1).nullable(),
});
export type OrderPage = z.infer<typeof orderPage>;

export function newestOrder(previous: ShopOrder | undefined, incoming: ShopOrder) {
  return previous && previous.version > incoming.version ? previous : incoming;
}

export function flattenOrders(pages: OrderPage[]) {
  const orders = new Map<string, ShopOrder>();
  for (const page of pages) {
    for (const item of page.items) orders.set(item.id, newestOrder(orders.get(item.id), item));
  }
  return [...orders.values()].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id),
  );
}

export function formatOrderDate(value: string) {
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(value),
  );
}
