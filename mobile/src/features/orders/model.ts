import { z } from 'zod';

const status = z.enum([
  'PENDING',
  'PREPARING',
  'DELIVERING',
  'ARRIVED',
  'COMPLETED',
  'REJECTED',
  'CANCELLED',
]);
const money = z.int().nonnegative();
const timestamp = z.iso.datetime({ offset: true });
const id = z.uuid();
export const orderSchema = z.object({
  id,
  code: z.string().min(1),
  restaurantId: id,
  restaurantName: z.string(),
  shopPhone: z.string(),
  customer: z.object({ name: z.string(), phone: z.string() }),
  pickupPoint: z.object({ id, name: z.string() }),
  items: z
    .array(
      z.object({
        dishId: id,
        name: z.string(),
        quantity: z.int().positive(),
        unitPrice: money,
        note: z.string().optional(),
      }),
    )
    .min(1),
  note: z.string().optional(),
  subtotal: money,
  deliveryFee: money,
  total: money,
  paymentMethod: z.enum(['COD', 'QR']),
  paymentStatus: z.enum(['UNPAID', 'REPORTED', 'PAID']),
  paymentRejectionReason: z.string().optional(),
  status,
  etaAt: timestamp.optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
  history: z.array(z.object({ status, at: timestamp, reason: z.string().optional() })).min(1),
  version: z.int().positive(),
});
export const pageSchema = z.object({
  items: z.array(orderSchema),
  nextCursor: z.string().min(1).nullable(),
});
export type Order = z.infer<typeof orderSchema>;
export type Group = 'active' | 'closed';
export const groups = { active: 'Đang xử lý', closed: 'Lịch sử' };
export const statuses = {
  PENDING: 'Chờ quán nhận',
  PREPARING: 'Đang chuẩn bị',
  DELIVERING: 'Đang giao',
  ARRIVED: 'Đã tới điểm nhận',
  COMPLETED: 'Hoàn tất',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Quán từ chối',
};
export const payments = {
  PAID: 'Đã thanh toán',
  REPORTED: 'Chờ quán xác nhận',
  UNPAID: 'Chưa thanh toán',
};
export function groupOf(state: Order['status']): Group {
  return ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(state) ? 'closed' : 'active';
}
export function vnd(value: number) {
  return value.toLocaleString('vi-VN') + ' ₫';
}
export function localTime(iso: string) {
  const d = new Date(iso);
  const pad = (v: number) => String(v).padStart(2, '0');
  return (
    pad(d.getHours()) +
    ':' +
    pad(d.getMinutes()) +
    '  ' +
    pad(d.getDate()) +
    '/' +
    pad(d.getMonth() + 1) +
    '/' +
    d.getFullYear()
  );
}

export function newestOrders(orders: Order[], group: Group) {
  const byId = new Map<string, Order>();
  for (const order of orders) {
    if ((byId.get(order.id)?.version ?? 0) < order.version) byId.set(order.id, order);
  }
  return Array.from(byId.values())
    .filter((order) => groupOf(order.status) === group)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id));
}
