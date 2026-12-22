import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { resolvePickup } from '../src/features/pickup/model';
import {
  addToCart,
  cartBlocker,
  emptyCart,
  orderTotals,
  removeFromCart,
  setLineQuantity,
  useCart,
  type Cart,
} from '../src/stores/cart';
import { createDrafts } from '../src/stores/draft';
import { usePickupSelection } from '../src/stores/pickup';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const shop = { id: id(1), name: 'Bún bò O Xuân', isOpen: true };
const gate = { id: id(2), name: 'Cổng B2 · KTX khu B' };
const dish = (n: number, name: string, price: number) => ({
  id: id(n),
  name,
  price,
  imageUrl: 'https://example.invalid/a.png',
  isAvailable: true,
});
const special = dish(3, 'Bún bò đặc biệt', 55000);
const plain = dish(4, 'Bún bò', 49000);
const [an, binh] = [id(20), id(21)];

function twoDishes(): Cart {
  let cart = emptyCart;
  for (const [item, note] of [
    [special, 'Không hành'],
    [plain, undefined],
  ] as const) {
    const result = addToCart(cart, { shop, dish: item, quantity: 1, note, mode: 'set' });
    assert.ok(result.ok);
    cart = result.cart;
  }
  return cart;
}

function phone() {
  const files = new Map<string, string>();
  return {
    files,
    drafts: () =>
      createDrafts({
        read: (name) => files.get(name) ?? null,
        write: (name, value) => void files.set(name, value),
        remove: (name) => void files.delete(name),
      }),
  };
}
/** Android tắt app: RAM mất, tệp trên máy còn. */
function killApp() {
  useCart.setState(emptyCart);
  usePickupSelection.setState({ selectedId: null });
}
beforeEach(killApp);

test('55.000 + 49.000 + 5.000 phí = 109.000; đổi số lượng không cộng phí hai lần', () => {
  const cart = twoDishes();
  assert.deepEqual(orderTotals(cart, 5000), {
    count: 2,
    subtotal: 104000,
    deliveryFee: 5000,
    total: 109000,
  });
  const more = setLineQuantity(cart, special.id, 3);
  assert.equal(orderTotals(more, 5000).total, 55000 * 3 + 49000 + 5000);
  assert.equal(more.lines[0]?.note, 'Không hành', 'ghi chú vẫn ở đúng món');
  assert.deepEqual(more.lines[1], cart.lines[1]);
  assert.equal(setLineQuantity(cart, special.id, 0).lines[0]?.quantity, 1);
  assert.equal(setLineQuantity(cart, special.id, 99).lines[0]?.quantity, 20);
});

test('xoá món cuối thì giỏ trống, không còn phí và không đặt được', () => {
  const one = removeFromCart(twoDishes(), special.id);
  assert.equal(orderTotals(one, 5000).total, 54000);
  const empty = removeFromCart(one, plain.id);
  assert.deepEqual(empty, emptyCart);
  assert.equal(orderTotals(empty, 5000).total, 0);
  assert.equal(cartBlocker(empty, { shopOpen: true, pickupReady: true }), 'empty');
});

test('chỉ đặt được khi quán mở, không có món hết và đã có điểm nhận', () => {
  const cart = twoDishes();
  const soldOut = { ...cart, lines: cart.lines.map((line) => ({ ...line, soldOut: true })) };
  const oneSoldOut = { ...cart, lines: [cart.lines[0]!, { ...cart.lines[1]!, soldOut: true }] };
  assert.equal(orderTotals(oneSoldOut, 5000).total, 60000, 'món hết không tính tiền');
  assert.equal(orderTotals(soldOut, 5000).total, 0);
  assert.equal(cartBlocker(cart, { shopOpen: true, pickupReady: false }), 'pickup');
  assert.equal(cartBlocker(cart, { shopOpen: false, pickupReady: true }), 'closed');
  assert.equal(cartBlocker(soldOut, { shopOpen: true, pickupReady: true }), 'sold-out');
  assert.equal(cartBlocker(cart, { shopOpen: true, pickupReady: true }), null);
});

test('điểm nhận đã lưu được đối chiếu lại với danh sách mới', () => {
  assert.deepEqual(resolvePickup([gate], gate.id), { kind: 'ready', point: gate });
  assert.deepEqual(resolvePickup([gate], id(9)), { kind: 'gone' });
  assert.deepEqual(resolvePickup(undefined, gate.id), { kind: 'unknown' });
  assert.deepEqual(resolvePickup([gate], null), { kind: 'none' });
});

test('app bị tắt khi chạy nền: mở lại còn nguyên giỏ, ghi chú và điểm nhận', () => {
  const { drafts } = phone();
  const before = drafts();
  before.open(an);
  useCart.setState(twoDishes());
  useCart.getState().setQuantity(special.id, 2);
  usePickupSelection.getState().select(gate.id);
  before.close({ keepCart: true });
  killApp();

  const after = drafts();
  after.open(an);
  const { shop: saved, lines } = useCart.getState();
  assert.equal(saved?.id, shop.id);
  assert.deepEqual(
    lines.map((line) => [line.dishId, line.quantity, line.note]),
    [
      [special.id, 2, 'Không hành'],
      [plain.id, 1, undefined],
    ],
  );
  assert.equal(usePickupSelection.getState().selectedId, gate.id);
  after.close({ keepCart: false });
});

test('mỗi tài khoản một giỏ; tự đăng xuất chỉ giữ điểm nhận, hết phiên thì giữ cả giỏ', () => {
  const { files, drafts } = phone();
  const store = drafts();
  store.open(an);
  useCart.setState(twoDishes());
  usePickupSelection.getState().select(gate.id);

  store.close({ keepCart: true });
  killApp();
  store.open(binh);
  assert.equal(useCart.getState().lines.length, 0, 'người khác không thấy giỏ');
  assert.equal(usePickupSelection.getState().selectedId, null);
  store.close({ keepCart: false });

  store.open(an);
  assert.equal(useCart.getState().lines.length, 2);
  assert.equal(useCart.getState().lines[0]?.note, 'Không hành');
  store.close({ keepCart: false });
  killApp();
  store.open(an);
  assert.equal(useCart.getState().lines.length, 0);
  assert.equal(usePickupSelection.getState().selectedId, gate.id);
  store.close({ keepCart: true });
  assert.equal(files.size, 1);
});

test('làm mới token không nạp đè giỏ đang sửa; tệp hỏng thì bắt đầu giỏ trống', () => {
  const { files, drafts } = phone();
  const store = drafts();
  store.open(an);
  useCart.setState(twoDishes());
  files.set(`cart-${an}.json`, '{"shop":');
  store.open(an);
  assert.equal(useCart.getState().lines.length, 2);
  store.close({ keepCart: true });
  store.open(an);
  assert.equal(useCart.getState().lines.length, 0);
  store.close({ keepCart: false });
});
