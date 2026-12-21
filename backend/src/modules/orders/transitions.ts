import { BadRequestException, ConflictException } from '@nestjs/common';
import type { OrderStatus } from '@prisma/client';
import { forbidden } from '../../common/access.errors';

export const ETA_MINUTES = [15, 20, 30] as const;
export const DELIVERY_STEPS = ['DELIVERING', 'ARRIVED', 'COMPLETED'] as const;

const transitions: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['PREPARING', 'REJECTED', 'CANCELLED'],
  PREPARING: ['DELIVERING'],
  DELIVERING: ['ARRIVED'],
  ARRIVED: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function orderConflict(
  currentStatus: OrderStatus,
  message = 'Không thể chuyển trạng thái. Tải lại đơn.',
) {
  return new ConflictException({ code: 'INVALID_TRANSITION', message, currentStatus });
}

export function invalidOrderField(field: string, message: string) {
  return new BadRequestException({
    code: 'VALIDATION_ERROR',
    message: 'Dữ liệu không hợp lệ.',
    errors: [{ field, message }],
  });
}

export function checkTransition(from: OrderStatus, to: OrderStatus, shop: boolean) {
  if (shop ? to === 'CANCELLED' : to !== 'CANCELLED') throw forbidden();
  if (!transitions[from].includes(to)) throw orderConflict(from);
}

export type OrderAction = {
  status: OrderStatus;
  etaMinutes?: number;
  reason?: string;
};

export function actionDetails({ status, etaMinutes, reason }: OrderAction, at: Date) {
  if (status === 'PREPARING') {
    if (!ETA_MINUTES.some((value) => value === etaMinutes))
      throw invalidOrderField('etaMinutes', 'Chọn 15, 20 hoặc 30 phút khi nhận đơn.');
  } else if (etaMinutes !== undefined) {
    throw invalidOrderField('etaMinutes', 'Chỉ gửi thời gian hẹn khi nhận đơn.');
  }

  if (status === 'REJECTED') {
    if (typeof reason !== 'string' || !reason.trim() || Array.from(reason).length > 200)
      throw invalidOrderField('reason', 'Nhập lý do từ chối từ 1 đến 200 ký tự.');
  } else if (reason !== undefined) {
    throw invalidOrderField('reason', 'Chỉ gửi lý do khi từ chối đơn.');
  }
  return {
    etaAt: status === 'PREPARING' ? new Date(at.getTime() + etaMinutes * 60000) : undefined,
    reason: reason?.trim(),
  };
}

// Asia/Ho_Chi_Minh is UTC+7. Keep the interval half-open at local midnight.
export function vietnamDay(now = Date.now()) {
  const offset = 7 * 3600000;
  const start = Math.floor((now + offset) / 86400000) * 86400000 - offset;
  return { gte: new Date(start), lt: new Date(start + 86400000) };
}
