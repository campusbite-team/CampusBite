import { z } from 'zod';
import { api, requireApiUrl } from '../../shared/api/client';
import { paymentReason, qrPayment } from './model';

type PaymentIdentity = { id: string; code: string; total: number };
export type Reconciliation = { kind: 'confirm' } | { kind: 'reject'; reason: string };

export async function getQrPayment(order: PaymentIdentity, signal: AbortSignal) {
  requireApiUrl();
  const { data } = await api.get<unknown>(`/orders/${z.uuid().parse(order.id)}/payment`, {
    signal,
  });
  return qrPayment
    .refine(
      (payment) =>
        payment.orderId === order.id &&
        payment.amount === order.total &&
        payment.reference === order.code,
    )
    .parse(data);
}

export async function writePayment(
  { id, version }: { id: string; version: number },
  action: { kind: 'report' } | Reconciliation,
) {
  requireApiUrl();
  const prefix = action.kind === 'report' ? '' : '/shops/me';
  const path = `${prefix}/orders/${z.uuid().parse(id)}/payment/${action.kind}`;
  const body =
    action.kind === 'reject' ? { reason: paymentReason.parse(action.reason) } : undefined;
  const { data } = await api.post<unknown>(path, body, {
    headers: { 'If-Match': `"${z.int().positive().parse(version)}"` },
  });
  return data;
}
