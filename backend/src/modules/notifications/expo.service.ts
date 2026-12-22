import { Injectable } from '@nestjs/common';
import type { NotificationType } from '@prisma/client';

const titles: Record<NotificationType, string> = {
  NEW_ORDER: 'Quán có đơn hàng mới',
  PREPARING: 'Quán đã nhận đơn',
  DELIVERING: 'Đơn hàng đang được giao',
  ARRIVED: 'Đơn hàng đã tới điểm nhận',
  REJECTED: 'Quán đã từ chối đơn hàng',
  PAYMENT_CONFIRMED: 'Quán đã xác nhận thanh toán',
  PAYMENT_REJECTED: 'Quán đã từ chối thanh toán',
};
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function message(
  to: string,
  event: { id: string; type: NotificationType; orderId: string },
  etaAt: Date | null,
) {
  const { type, orderId, id: eventId } = event;
  const eta = type === 'PREPARING' && etaAt ? 'Dự kiến tới lúc ' + clock.format(etaAt) + '. ' : '';
  return {
    to,
    title: titles[type],
    body: eta + 'Mở CampusBite để xem chi tiết.',
    data: { eventId, orderId, type },
  };
}

export const pushEnabled = () => process.env.EXPO_PUSH_ENABLED === 'true';

type Result = { ticketId: string } | 'ACCEPTED' | 'UNREGISTERED' | 'RETRY' | 'FAILED';
type ResponseItem = { status?: string; id?: string; details?: { error?: string } };

@Injectable()
export class ExpoService {
  get enabled() {
    return pushEnabled();
  }

  async send(payload: ReturnType<typeof message>) {
    return this.request(payload);
  }
  async receipt(ticketId: string) {
    return this.request({ ids: [ticketId] }, ticketId);
  }

  private async request(body: object, ticketId?: string): Promise<Result> {
    if (!this.enabled) return 'FAILED';
    const secret = process.env.EXPO_ACCESS_TOKEN;
    const path = ticketId ? 'getReceipts' : 'send';
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/' + path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(secret ? { Authorization: 'Bearer ' + secret } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(8000),
        redirect: 'error',
      });
      if (response.status === 429 || response.status >= 500) return 'RETRY';
      if (!response.ok) return 'FAILED';
      const { data } = (await response.json()) as {
        data?: ResponseItem | Record<string, ResponseItem>;
      };
      const item: ResponseItem = ticketId ? data?.[ticketId] : data;
      if (!item) return ticketId ? 'RETRY' : 'FAILED';
      if (item.status === 'ok') {
        if (ticketId) return 'ACCEPTED';
        return typeof item.id === 'string' && item.id ? { ticketId: item.id } : 'FAILED';
      }
      if (item.details?.error === 'DeviceNotRegistered') return 'UNREGISTERED';
      return item.details?.error === 'MessageRateExceeded' ? 'RETRY' : 'FAILED';
    } catch {
      // Never log the request, access token or provider response.
      return 'RETRY';
    }
  }
}
