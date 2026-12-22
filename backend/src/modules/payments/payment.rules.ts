import { BadRequestException, ConflictException, HttpException, HttpStatus } from '@nestjs/common';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';

export const QR_ACTIVE_ORDER_STATUSES = ['PREPARING', 'DELIVERING', 'ARRIVED'] as const;
export const QR_PAYLOAD_PREFIX = 'CAMPUSBITE-TEST:';

export type PaymentAction = 'report' | 'confirm' | 'reject';

type PaymentOrderState = {
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
};

const activeOrderStatuses = new Set<OrderStatus>(QR_ACTIVE_ORDER_STATUSES);

export function paymentConflict() {
  return new ConflictException({
    code: 'PAYMENT_CONFLICT',
    message: 'Phương thức hoặc trạng thái không cho phép thao tác này.',
  });
}

export function staleOrder(currentVersion: number) {
  return new HttpException(
    {
      code: 'STALE_ORDER',
      message: 'Đơn đã thay đổi. Tải lại trước khi tiếp tục.',
      currentVersion,
    },
    HttpStatus.PRECONDITION_FAILED,
  );
}

export function parseIfMatchVersion(value?: string): number {
  if (!value || !/^"[1-9][0-9]*"$/.test(value) || !Number.isSafeInteger(Number(value.slice(1, -1))))
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'If-Match phải là version trong dấu nháy kép.',
      errors: [{ field: 'If-Match', message: 'Ví dụ "2"' }],
    });
  return Number(value.slice(1, -1));
}

export function normalizeRejectionReason(reason: unknown): string {
  if (typeof reason !== 'string')
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu không hợp lệ.',
      errors: [{ field: 'reason', message: 'Nhập lý do từ chối từ 1 đến 200 ký tự.' }],
    });
  const trimmed = reason.trim();
  const length = Array.from(trimmed).length;
  if (length < 1 || length > 200)
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu không hợp lệ.',
      errors: [{ field: 'reason', message: 'Nhập lý do từ chối từ 1 đến 200 ký tự.' }],
    });
  return trimmed;
}

export function assertCanReadQr(order: PaymentOrderState): void {
  if (
    order.paymentMethod !== 'QR' ||
    !activeOrderStatuses.has(order.status) ||
    order.paymentStatus === 'PAID'
  ) {
    throw paymentConflict();
  }
}

export function resolvePaymentAction(
  order: PaymentOrderState,
  action: PaymentAction,
): { noop: true } | { noop: false; nextStatus: PaymentStatus } {
  if (order.paymentMethod !== 'QR') throw paymentConflict();

  if (action === 'report') {
    if (order.paymentStatus === 'REPORTED') return { noop: true };
    if (!activeOrderStatuses.has(order.status) || order.paymentStatus !== 'UNPAID')
      throw paymentConflict();
    return { noop: false, nextStatus: 'REPORTED' };
  }

  if (action === 'confirm') {
    if (order.paymentStatus === 'PAID') return { noop: true };
    if (!activeOrderStatuses.has(order.status) || order.paymentStatus !== 'REPORTED')
      throw paymentConflict();
    return { noop: false, nextStatus: 'PAID' };
  }

  if (!activeOrderStatuses.has(order.status) || order.paymentStatus !== 'REPORTED')
    throw paymentConflict();
  return { noop: false, nextStatus: 'UNPAID' };
}

export function buildQrPaymentData(order: { id: string; code: string; total: number }) {
  return {
    orderId: order.id,
    amount: order.total,
    reference: order.code,
    qrPayload: QR_PAYLOAD_PREFIX + order.code,
    testOnly: true as const,
  };
}

export function presentPayment(row: {
  orderId: string;
  amount: number;
  reference: string;
  qrPayload: string;
  testOnly: boolean;
}) {
  return {
    orderId: row.orderId,
    amount: row.amount,
    reference: row.reference,
    qrPayload: row.qrPayload,
    testOnly: true as const,
  };
}
