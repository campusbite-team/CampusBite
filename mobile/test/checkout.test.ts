import assert from 'node:assert/strict';
import test from 'node:test';
import { AxiosError, type AxiosResponse } from 'axios';
import {
  clearedByQuote,
  quoteSchema,
  readRejection,
  rejectionMessage,
  sameIntent,
  sendAttempt,
} from '../src/features/checkout/placement';
import type { OrderAttempt } from '../src/stores/attempt';
import { useOrderAttempt } from '../src/stores/attempt';
import { emptyCart, markSoldOut, useCart, type Cart } from '../src/stores/cart';
import { createDrafts } from '../src/stores/draft';
import { usePickupSelection } from '../src/stores/pickup';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const items = [
  { dishId: id(3), quantity: 1, note: 'Không hành' },
  { dishId: id(4), quantity: 1 },
];
const attempt: OrderAttempt = {
  key: id(8),
  body: {
    restaurantId: id(1),
    pickupPointId: id(2),
    items,
    paymentMethod: 'COD',
    expectedTotal: 109000,
  },
};
const at = '2026-12-22T08:00:00.000Z';
const order = {
  id: id(50),
  code: 'CB1',
  restaurantId: id(1),
  restaurantName: 'Bún bò O Xuân',
  shopPhone: '0900000000',
  customer: { name: 'An', phone: '0900000001' },
  pickupPoint: { id: id(2), name: 'Cổng B2' },
  items: [{ dishId: id(3), name: 'Bún bò', quantity: 1, unitPrice: 55000 }],
  subtotal: 55000,
  deliveryFee: 5000,
  total: 60000,
  paymentMethod: 'COD',
  paymentStatus: 'UNPAID',
  status: 'PENDING',
  createdAt: at,
  updatedAt: at,
  history: [{ status: 'PENDING', at }],
  version: 1,
};
const httpError = (status: number, data: unknown) =>
  new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, { status, data } as AxiosResponse);
const rejecting = (error: unknown) => () => Promise.reject(error);

test('gửi đúng khoá và body; 201 đúng schema mới tính là đã tạo đơn', async () => {
  const sent: unknown[] = [];
  const placed = await sendAttempt(attempt, async (body, config) => {
    sent.push(body, config.headers['Idempotency-Key']);
    return { data: order };
  });
  assert.deepEqual(sent, [attempt.body, attempt.key]);
  assert.equal(placed.kind === 'placed' && placed.order.id, order.id);
  const odd = await sendAttempt(attempt, async () => ({ data: { ok: true } }));
  assert.equal(odd.kind, 'unknown', 'phản hồi lạ không được coi là chưa có đơn');
});

test('mất phản hồi, lỗi server, hết phiên: chưa rõ kết quả nên giữ khoá', async () => {
  const errors = [
    new AxiosError('x', 'ERR_NETWORK'),
    new AxiosError('x', 'ECONNABORTED'),
    httpError(500, { code: 'INTERNAL', message: 'x' }),
    httpError(401, { code: 'UNAUTHENTICATED', message: 'x' }),
    httpError(429, { code: 'RATE_LIMITED', message: 'x' }),
    httpError(404, '<html>proxy</html>'),
  ];
  for (const error of errors)
    assert.equal((await sendAttempt(attempt, rejecting(error))).kind, 'unknown');
});

test('409 món hết nêu đúng món; giỏ giữ các món còn lại', async () => {
  const data = { code: 'DISH_UNAVAILABLE', message: 'Món vừa hết', dishIds: [id(3)] };
  const result = await sendAttempt(attempt, rejecting(httpError(409, data)));
  assert.ok(result.kind === 'rejected');
  assert.deepEqual(result.rejection.dishIds, [id(3)]);
  const line = { name: 'x', unitPrice: 1, imageUrl: '', quantity: 1 };
  const cart = { ...emptyCart, lines: items.map((item) => ({ ...line, ...item })) };
  assert.deepEqual(
    markSoldOut(cart, result.rejection.dishIds).lines.map((l) => [l.dishId, !!l.soldOut, l.note]),
    [
      [id(3), true, 'Không hành'],
      [id(4), false, undefined],
    ],
  );
});

test('lỗi khác có câu báo riêng theo code và field', () => {
  const read = (status: number, data: object) => {
    const rejection = readRejection(httpError(status, { message: 'x', ...data }), items);
    assert.ok(rejection);
    return rejection;
  };
  const changed = read(409, { code: 'TOTAL_CHANGED', currentTotal: 114000 });
  assert.equal(changed.currentTotal, 114000);
  assert.match(rejectionMessage(changed).title, /Tổng tiền/);
  assert.match(rejectionMessage(read(409, { code: 'SHOP_CLOSED' })).title, /tạm đóng/);
  assert.equal(clearedByQuote(changed), false, 'người dùng phải xác nhận tổng mới');
  assert.equal(clearedByQuote(read(409, { code: 'SHOP_CLOSED' })), true);
  const invalid = (field: string) => read(400, { code: 'VALIDATION_ERROR', errors: [{ field }] });
  assert.match(rejectionMessage(invalid('pickupPointId')).title, /Điểm nhận/);
  assert.match(rejectionMessage(invalid('customer.phone')).title, /Liên hệ/);
  assert.deepEqual(invalid('items.1.dishId').dishIds, [id(4)], 'món đã bị xoá khỏi quán');
});

test('sửa giỏ, ghi chú, điểm nhận hoặc cách trả là yêu cầu mới; đổi giá thì không', () => {
  const { body } = attempt;
  const [first, second] = items;
  assert.ok(sameIntent(body, { ...body, expectedTotal: 1 } as typeof body));
  assert.ok(!sameIntent(body, { ...body, items: [{ ...first!, quantity: 2 }, second!] }));
  assert.ok(!sameIntent(body, { ...body, items: [{ ...first!, note: 'Cay' }, second!] }));
  assert.ok(!sameIntent(body, { ...body, items: [first!] }));
  assert.ok(!sameIntent(body, { ...body, note: 'Gọi trước' }));
  assert.ok(!sameIntent(body, { ...body, paymentMethod: 'QR' }));
  assert.ok(!sameIntent(body, { ...body, pickupPointId: id(9) }));
});

test('app bị tắt khi chờ phản hồi: mở lại còn đúng khoá và nội dung; đăng xuất thì bỏ', () => {
  const files = new Map<string, string>();
  const drafts = createDrafts({
    read: (name) => files.get(name) ?? null,
    write: (name, value) => void files.set(name, value),
    remove: (name) => void files.delete(name),
  });
  const cart: Cart = {
    shop: { id: id(1), name: 'Bún bò O Xuân' },
    lines: [{ dishId: id(3), name: 'Bún bò', unitPrice: 55000, imageUrl: '', quantity: 1 }],
  };
  const forget = () => {
    useCart.setState(emptyCart);
    usePickupSelection.setState({ selectedId: null });
    useOrderAttempt.setState({ attempt: null });
  };
  const [an, binh] = [id(20), id(21)];
  drafts.open(an);
  useCart.setState(cart);
  useOrderAttempt.getState().setAttempt(attempt);
  drafts.close({ keepCart: true });
  forget();
  drafts.open(binh);
  assert.equal(useOrderAttempt.getState().attempt, null);
  drafts.close({ keepCart: true });
  drafts.open(an);
  assert.deepEqual(useOrderAttempt.getState().attempt, attempt);
  assert.equal(useCart.getState().lines.length, 1);
  drafts.close({ keepCart: false });
  forget();
  drafts.open(an);
  assert.equal(useOrderAttempt.getState().attempt, null);
  drafts.close({ keepCart: false });

  // Tệp do bản #20 ghi chưa có trường attempt vẫn đọc được.
  files.set(`cart-${an}.json`, JSON.stringify({ ...cart, pickupId: id(2) }));
  drafts.open(an);
  assert.equal(useCart.getState().lines.length, 1);
  drafts.close({ keepCart: false });
});

test('báo giá trong contract đọc được', () => {
  const quote = quoteSchema.parse({
    restaurantId: id(1),
    pickupPoint: { id: id(2), name: 'Cổng B2 · KTX khu B' },
    items: [
      { dishId: id(3), quantity: 1, note: 'Không hành', name: 'Bún bò đặc biệt', unitPrice: 55000 },
      { dishId: id(4), quantity: 1, name: 'Bún bò', unitPrice: 49000 },
    ],
    subtotal: 104000,
    deliveryFee: 5000,
    total: 109000,
  });
  assert.equal(quote.total, 109000);
});
