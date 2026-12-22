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

export function dialUrl(order: Order) {
  return order.status === 'ARRIVED' && /^0[0-9]{9}$/.test(order.shopPhone)
    ? 'tel:' + order.shopPhone
    : null;
}
