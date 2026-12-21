import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { canOrder, menu, visibleDishes, type Dish } from '../src/features/restaurants/model';
import {
  MAX_LINES,
  addToCart,
  cartTotals,
  emptyCart,
  reconcileCart,
  removeFromCart,
  toOrderLines,
  useCart,
  type AddInput,
  type Cart,
} from '../src/stores/cart';

const spec = parse(readFileSync('../docs/api/openapi.yaml', 'utf8'));
const menuExample =
  spec.paths['/restaurants/{restaurantId}/dishes'].get.responses['200'].content['application/json']
    .examples.menu.value;
const [special, plain] = menu.parse(menuExample) as [Dish, Dish];
const shopA = { id: '00000000-0000-4000-8000-000000000001', name: 'Bún bò O Xuân', isOpen: true };
const shopB = { id: '00000000-0000-4000-8000-0000000000b2', name: 'Cơm tấm 88', isOpen: true };

function add(cart: Cart, patch: Partial<AddInput> = {}) {
  return addToCart(cart, { shop: shopA, dish: special, quantity: 1, mode: 'set', ...patch });
}

function filled(result: ReturnType<typeof addToCart>) {
  assert.equal(result.ok, true);
  return (result as { ok: true; cart: Cart }).cart;
}

test('the contract menu example parses; hidden dishes never become orderable', () => {
  assert.equal(special.price, 55000);
  const hidden = { ...plain, isHidden: true };
  assert.deepEqual(
    visibleDishes([special, hidden]).map((d) => d.id),
    [special.id],
  );
  assert.equal(menu.safeParse([{ ...special, price: 0 }]).success, false);
});

test('a closed shop or sold-out dish cannot be added', () => {
  assert.equal(canOrder({ isOpen: false }, special), false);
  assert.equal(canOrder(shopA, { isAvailable: false }), false);
  assert.deepEqual(add(emptyCart, { shop: { ...shopA, isOpen: false } }), {
    ok: false,
    reason: 'closed',
  });
  assert.deepEqual(add(emptyCart, { dish: { ...special, isAvailable: false } }), {
    ok: false,
    reason: 'unavailable',
  });
});

test('detail screen sets quantity and note; quick add increments and keeps the note', () => {
  let cart = filled(add(emptyCart, { quantity: 2, note: '  Không hành  ' }));
  assert.deepEqual(cart.lines[0], {
    dishId: special.id,
    name: special.name,
    unitPrice: 55000,
    imageUrl: special.imageUrl,
    quantity: 2,
    note: 'Không hành',
  });
  cart = filled(add(cart, { mode: 'increment' }));
  assert.equal(cart.lines.length, 1, 'the same dish stays one line');
  assert.equal(cart.lines[0]?.quantity, 3);
  assert.equal(cart.lines[0]?.note, 'Không hành');
  cart = filled(add(cart, { quantity: 1, note: '   ' }));
  assert.equal(cart.lines[0]?.note, undefined, 'a blank note is dropped, not sent as ""');
});

test('quantity stays within 1..20', () => {
  assert.equal(filled(add(emptyCart, { quantity: 0 })).lines[0]?.quantity, 1);
  assert.equal(filled(add(emptyCart, { quantity: 99 })).lines[0]?.quantity, 20);
  const full = filled(add(emptyCart, { quantity: 20 }));
  assert.equal(filled(add(full, { mode: 'increment' })).lines[0]?.quantity, 20);
});

test('a dish from another shop never joins the current cart', () => {
  const cart = filled(add(emptyCart));
  assert.deepEqual(add(cart, { shop: shopB, dish: plain }), { ok: false, reason: 'other-shop' });

  useCart.setState(cart);
  const kept = useCart.getState().add({ shop: shopB, dish: plain, quantity: 1, mode: 'set' });
  assert.equal(kept.ok, false);
  assert.equal(useCart.getState().shop?.id, shopA.id, 'cart untouched until the user confirms');

  useCart.getState().add({ shop: shopB, dish: plain, quantity: 1, mode: 'set' }, { replace: true });
  assert.equal(useCart.getState().shop?.id, shopB.id);
  assert.deepEqual(
    useCart.getState().lines.map((l) => l.dishId),
    [plain.id],
  );
  useCart.getState().clear();
});

test('at most ten different dishes per cart', () => {
  let cart = emptyCart;
  for (let i = 0; i < MAX_LINES; i++) {
    const id = `10000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    cart = filled(add(cart, { dish: { ...special, id } }));
  }
  assert.deepEqual(add(cart, { dish: plain }), { ok: false, reason: 'full' });
  const again = { ...special, id: cart.lines[0]!.dishId };
  const bumped = filled(add(cart, { dish: again, mode: 'increment' }));
  assert.equal(
    bumped.lines.length,
    MAX_LINES,
    'adding more of a dish already in a full cart works',
  );
});

test('a refreshed menu marks sold-out or hidden dishes and updates prices', () => {
  let cart = filled(add(emptyCart));
  cart = filled(add(cart, { dish: plain }));
  const fresh = [
    { ...special, price: 60000 },
    { ...plain, isAvailable: false },
  ];
  const next = reconcileCart(cart, shopA.id, fresh);
  assert.equal(next.lines[0]?.unitPrice, 60000);
  assert.equal(next.lines[0]?.soldOut, undefined);
  assert.equal(next.lines[1]?.soldOut, true);
  assert.equal(reconcileCart(next, shopA.id, fresh), next, 'no change keeps the same object');
  assert.equal(reconcileCart(cart, shopB.id, []), cart, 'another shop menu is ignored');
  const hidden = reconcileCart(cart, shopA.id, [special, { ...plain, isHidden: true }]);
  assert.equal(hidden.lines[1]?.soldOut, true);
});

test('totals and order lines match the contract Line shape', () => {
  let cart = filled(add(emptyCart, { note: 'Không hành' }));
  cart = filled(add(cart, { dish: plain }));
  assert.deepEqual(cartTotals(cart), { count: 2, subtotal: 104000 });
  assert.deepEqual(toOrderLines(cart), [
    { dishId: special.id, quantity: 1, note: 'Không hành' },
    { dishId: plain.id, quantity: 1 },
  ]);
  assert.deepEqual(removeFromCart(removeFromCart(cart, special.id), plain.id), emptyCart);
});
