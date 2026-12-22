import { z } from 'zod';

type PaymentOrder = {
  paymentMethod: 'COD' | 'QR';
  status: string;
  paymentStatus: 'UNPAID' | 'REPORTED' | 'PAID';
};

export function isOpenQr({ paymentMethod, status, paymentStatus }: PaymentOrder) {
  return (
    paymentMethod === 'QR' &&
    paymentStatus !== 'PAID' &&
    (status === 'PREPARING' || status === 'DELIVERING' || status === 'ARRIVED')
  );
}

export function canReportPayment(order: PaymentOrder) {
  return isOpenQr(order) && order.paymentStatus === 'UNPAID';
}

export function canReconcilePayment(order: PaymentOrder) {
  return isOpenQr(order) && order.paymentStatus === 'REPORTED';
}

export const paymentReason = z
  .string()
  .trim()
  .refine((reason) => reason.length > 0 && [...reason].length <= 200);

export const qrPayment = z.object({
  orderId: z.uuid(),
  amount: z.int().min(0).max(2147483647),
  reference: z.string().min(1).max(200),
  qrPayload: z.string().startsWith('CAMPUSBITE-TEST:'),
  testOnly: z.literal(true),
});
