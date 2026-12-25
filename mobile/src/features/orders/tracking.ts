import { type Order } from './model';

const milestones: Order['status'][] = [
  'PENDING',
  'PREPARING',
  'DELIVERING',
  'ARRIVED',
  'COMPLETED',
];

export function timeline(order: Order) {
  const steps =
    order.status === 'REJECTED' || order.status === 'CANCELLED'
      ? ['PENDING' as const, order.status]
      : milestones;
  return steps.map((status) => ({
    status,
    at: order.history.find((event) => event.status === status)?.at,
    current: status === order.status,
  }));
}

/** Mốc ban đầu cố định theo giờ đặt; khi nhận đơn, giờ quán hẹn là nguồn chính thức. */
export function arrivalEstimate(order: Order, now = Date.now()) {
  const provisional = order.status === 'PENDING';
  if (!provisional && order.status !== 'PREPARING' && order.status !== 'DELIVERING') {
    return null;
  }
  const at = provisional
    ? new Date(Date.parse(order.createdAt) + 30 * 60 * 1000).toISOString()
    : order.etaAt;
  return at ? { at, provisional, overdue: Date.parse(at) <= now } : null;
}

export function dialUrl(order: Order) {
  return order.status === 'ARRIVED' && /^0[0-9]{9}$/.test(order.shopPhone)
    ? 'tel:' + order.shopPhone
    : null;
}
