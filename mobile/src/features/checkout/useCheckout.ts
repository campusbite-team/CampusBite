import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { api, requireApiUrl } from '../../shared/api/client';
import { recheckNetwork } from '../../shared/api/network';
import { confirmAction } from '../../shared/ui/dialog';
import { randomUuid } from '../../shared/uuid';
import { useOrderAttempt, type OrderAttempt, type PaymentMethod } from '../../stores/attempt';
import { toOrderLines, useCart, type Cart } from '../../stores/cart';
import { usePickupSelection } from '../../stores/pickup';
import { auth } from '../auth/session';
import { orderDetail } from '../orders/api';
import type { Order } from '../orders/model';
import { restaurantKeys } from '../restaurants/useRestaurants';
import {
  clearedByQuote,
  quoteSchema,
  readRejection,
  sameIntent,
  sendAttempt,
  type Intent,
  type Rejection,
} from './placement';
import { beginCheckout } from './submit';

type Options = {
  userId: string;
  cart: Cart & { shop: NonNullable<Cart['shop']> };
  /** null khi chưa chọn hoặc điểm nhận không còn trong danh sách. */
  pickupId: string | null;
  onPlaced: (order: Order) => void;
};

/** Báo giá, gửi đơn và khôi phục khi mất phản hồi, theo docs/api/issue-24.md. */
export function useCheckout({ userId, cart, pickupId, onPlaced }: Options) {
  const client = useQueryClient();
  const attempt = useOrderAttempt((state) => state.attempt);
  const setAttempt = useOrderAttempt((state) => state.setAttempt);
  const savedPickupId = usePickupSelection((state) => state.selectedId);
  const markSoldOut = useCart((state) => state.markSoldOut);
  const items = toOrderLines(cart);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    attempt?.body.paymentMethod ?? 'COD',
  );
  const [note, setNote] = useState(attempt?.body.note ?? '');
  const [sending, setSending] = useState<'new' | 'again' | null>(null);
  const [rejection, setRejection] = useState<(Rejection & { at: number }) | null>(null);
  const busy = useRef(false);
  // Một lượt đo cho mỗi lần vào màn; gửi lại yêu cầu dở thì dùng tiếp lượt cũ (#32).
  const [measured] = useState(() => beginCheckout(attempt?.reference));

  const trimmed = note.trim();
  const intentAt = (pickupPointId: string): Intent => ({
    restaurantId: cart.shop.id,
    pickupPointId,
    items,
    paymentMethod,
    ...(trimmed ? { note: trimmed } : {}),
  });
  const intent = pickupId ? intentAt(pickupId) : null;
  // So với điểm nhận đã lưu: mất mạng, chưa tải được danh sách điểm nhận vẫn phải nhận ra yêu cầu dở.
  const pending =
    attempt && savedPickupId && sameIntent(attempt.body, intentAt(savedPickupId)) ? attempt : null;
  const soldOut = cart.lines.filter((line) => line.soldOut);

  const quoteInput = { restaurantId: cart.shop.id, pickupPointId: pickupId, items };
  const quote = useQuery({
    queryKey: ['quote', userId, quoteInput],
    enabled: !!pickupId && soldOut.length === 0 && !pending,
    staleTime: 0,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      requireApiUrl();
      // Cách thanh toán không ảnh hưởng giá nên không tải lại báo giá khi đổi COD/QR.
      const body = { ...quoteInput, paymentMethod: 'COD' };
      const { data } = await api.post<unknown>('/orders/preview', body, { signal });
      return quoteSchema.parse(data);
    },
  });
  const quoteRejection = quote.error ? readRejection(quote.error, items) : null;

  const settled =
    !!rejection &&
    clearedByQuote(rejection) &&
    quote.isSuccess &&
    quote.dataUpdatedAt > rejection.at;

  const unavailable = quoteRejection?.dishIds.join();
  useEffect(() => {
    if (unavailable) markSoldOut(unavailable.split(','));
  }, [unavailable, markSoldOut]);

  async function send(next: OrderAttempt, kind: 'new' | 'again') {
    const epoch = auth.epoch();
    // Ghi khoá xuống máy trước khi gửi: app bị tắt giữa chừng vẫn gửi lại được đúng yêu cầu này.
    setAttempt(next);
    setRejection(null);
    setSending(kind);
    const outcome = await sendAttempt(next, measured.submit);
    // Đã đăng xuất hoặc đổi tài khoản trong lúc chờ: không đụng vào dữ liệu của người mới.
    if (auth.epoch() !== epoch) return;
    setSending(null);
    if (outcome.kind === 'unknown') return;
    setAttempt(null);
    if (outcome.kind === 'placed') {
      const { order } = outcome;
      const detail = orderDetail(userId, order.id).queryKey;
      client.setQueryData(detail, order);
      void client.invalidateQueries({ queryKey: ['orders', userId, 'list'] });
      onPlaced(order);
      return;
    }
    if (outcome.rejection.dishIds.length > 0) markSoldOut(outcome.rejection.dishIds);
    setRejection({ ...outcome.rejection, at: Date.now() });
    void client.invalidateQueries({ queryKey: restaurantKeys.detail(cart.shop.id) });
    void client.invalidateQueries({ queryKey: ['pickup-points'] });
    void client.invalidateQueries({ queryKey: ['quote', userId] });
  }

  /** Chặn bấm hai lần ngay trong cùng một khung hình, trước khi nút kịp khoá. */
  async function once(task: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
    } finally {
      busy.current = false;
    }
  }

  const place = () =>
    once(async () => {
      const total = quote.data?.total;
      if (!intent || total === undefined || pending) return;
      if (attempt) {
        const agreed = await confirmAction({
          title: 'Lần đặt trước chưa rõ kết quả',
          message:
            'Đơn trước có thể đã được tạo. Kiểm tra mục Đơn hàng trước, vì đặt tiếp sẽ tạo thêm một đơn mới.',
          confirm: 'Vẫn đặt đơn mới',
          cancel: 'Để tôi kiểm tra',
        });
        if (!agreed) return;
      }
      // Biết chắc đang mất mạng thì chưa gửi, để không phải nghi ngờ đơn đã tạo hay chưa.
      if (!(await recheckNetwork())) return;
      const body = { ...intent, expectedTotal: total };
      await send({ key: randomUuid(), reference: measured.reference, body }, 'new');
    });

  const sendAgain = () =>
    once(async () => {
      if (pending) await send(pending, 'again');
    });

  return {
    paymentMethod,
    setPaymentMethod,
    note,
    setNote,
    quote,
    soldOut,
    sending,
    rejection: quoteRejection ?? (settled ? null : rejection),
    /** Yêu cầu đã gửi mà chưa rõ kết quả; đang gửi lần đầu thì vẫn hiện màn xác nhận. */
    unresolved: !!pending && sending !== 'new',
    place,
    sendAgain,
  };
}
