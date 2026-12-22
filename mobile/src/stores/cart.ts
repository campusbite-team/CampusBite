import { create } from 'zustand';

// Giới hạn theo schema PreviewInput và Line trong docs/api/openapi.yaml.
export const MAX_LINES = 10;
export const MAX_QUANTITY = 20;
export const MAX_NOTE = 200;

export type CartShop = { id: string; name: string };

export type CartLine = {
  dishId: string;
  name: string;
  unitPrice: number;
  imageUrl: string;
  quantity: number;
  note?: string;
  /** Lần tải thực đơn gần nhất cho thấy món đã hết hoặc bị ẩn. Phải bỏ khỏi giỏ trước khi đặt. */
  soldOut?: boolean;
};

/** Giỏ chỉ chứa món của một quán; mỗi món một dòng vì contract không cho trùng dishId. */
export type Cart = { shop: CartShop | null; lines: CartLine[] };

type DishLike = { id: string; name: string; price: number; imageUrl: string; isAvailable: boolean };

export type AddInput = {
  shop: CartShop & { isOpen: boolean };
  dish: DishLike;
  quantity: number;
  note?: string;
  /** 'set': màn chi tiết món ghi đè số lượng và ghi chú. 'increment': nút + trên thẻ món cộng thêm. */
  mode: 'set' | 'increment';
};

export type AddResult =
  | { ok: true; cart: Cart }
  | { ok: false; reason: 'closed' | 'unavailable' | 'other-shop' | 'full' };

export const emptyCart: Cart = { shop: null, lines: [] };

export function clampQuantity(value: number) {
  return Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(value) || 1));
}

/** Bỏ khoảng trắng; chuỗi rỗng thành undefined vì contract yêu cầu note dài ít nhất 1 ký tự. */
export function cleanNote(note: string | undefined) {
  const text = note?.trim();
  return text ? text.slice(0, MAX_NOTE) : undefined;
}

export function addToCart(cart: Cart, input: AddInput): AddResult {
  if (!input.shop.isOpen) return { ok: false, reason: 'closed' };
  if (!input.dish.isAvailable) return { ok: false, reason: 'unavailable' };
  const sameShop = cart.shop?.id === input.shop.id;
  // Không bao giờ trộn món hai quán: người dùng phải xác nhận xoá giỏ cũ trước.
  if (!sameShop && cart.lines.length > 0) return { ok: false, reason: 'other-shop' };
  const base = sameShop ? cart.lines : [];
  const existing = base.find((line) => line.dishId === input.dish.id);
  if (!existing && base.length >= MAX_LINES) return { ok: false, reason: 'full' };

  const quantity =
    input.mode === 'increment'
      ? clampQuantity((existing?.quantity ?? 0) + input.quantity)
      : clampQuantity(input.quantity);
  const note = input.mode === 'increment' ? existing?.note : cleanNote(input.note);
  const line: CartLine = {
    dishId: input.dish.id,
    name: input.dish.name,
    unitPrice: input.dish.price,
    imageUrl: input.dish.imageUrl,
    quantity,
    ...(note ? { note } : {}),
  };
  const lines = existing
    ? base.map((item) => (item.dishId === line.dishId ? line : item))
    : [...base, line];
  return { ok: true, cart: { shop: { id: input.shop.id, name: input.shop.name }, lines } };
}

/** Đổi số lượng ngay trong giỏ; ghi chú và các món khác giữ nguyên. */
export function setLineQuantity(cart: Cart, dishId: string, quantity: number): Cart {
  return {
    ...cart,
    lines: cart.lines.map((line) =>
      line.dishId === dishId ? { ...line, quantity: clampQuantity(quantity) } : line,
    ),
  };
}

/** Server báo món vừa hết khi đặt: đánh dấu đúng món đó, giữ nguyên các món khác. */
export function markSoldOut(cart: Cart, dishIds: string[]): Cart {
  return {
    ...cart,
    lines: cart.lines.map((line) =>
      dishIds.includes(line.dishId) ? { ...line, soldOut: true } : line,
    ),
  };
}

export function removeFromCart(cart: Cart, dishId: string): Cart {
  const lines = cart.lines.filter((line) => line.dishId !== dishId);
  return lines.length ? { ...cart, lines } : emptyCart;
}

/**
 * Cập nhật tên, giá và tình trạng theo thực đơn vừa tải của đúng quán trong giỏ.
 * Món không còn trong thực đơn (bị ẩn hoặc xoá) được đánh dấu hết, không tự xoá khỏi giỏ.
 * Trả về chính `cart` nếu không có gì đổi để store không render lại vô ích.
 */
export function reconcileCart(
  cart: Cart,
  shopId: string,
  dishes: (DishLike & { isHidden?: boolean })[],
): Cart {
  if (cart.shop?.id !== shopId) return cart;
  let changed = false;
  const lines = cart.lines.map((line) => {
    const fresh = dishes.find((item) => item.id === line.dishId && !item.isHidden);
    const soldOut = !fresh || !fresh.isAvailable;
    const name = fresh?.name ?? line.name;
    const unitPrice = fresh?.price ?? line.unitPrice;
    if (soldOut === !!line.soldOut && name === line.name && unitPrice === line.unitPrice) {
      return line;
    }
    changed = true;
    const { soldOut: _old, ...rest } = line;
    return { ...rest, name, unitPrice, ...(soldOut ? { soldOut: true } : {}) };
  });
  return changed ? { ...cart, lines } : cart;
}

export function cartTotals(cart: Cart) {
  return cart.lines.reduce(
    (sum, line) => ({
      count: sum.count + line.quantity,
      subtotal: sum.subtotal + line.quantity * line.unitPrice,
    }),
    { count: 0, subtotal: 0 },
  );
}

/**
 * Số tiền phải trả: bỏ món đã hết vì không đặt được. Phí giao tính một lần cho cả đơn, không theo
 * số món; không còn món nào thì không có phí.
 */
export function orderTotals(cart: Cart, deliveryFee: number) {
  const lines = cart.lines.filter((line) => !line.soldOut);
  const { count, subtotal } = cartTotals({ ...cart, lines });
  const fee = count > 0 ? deliveryFee : 0;
  return { count, subtotal, deliveryFee: fee, total: subtotal + fee };
}

export type CartBlocker = 'empty' | 'closed' | 'sold-out' | 'pickup';

/** Lý do đầu tiên khiến giỏ chưa đặt được, theo thứ tự người dùng cần xử lý. */
export function cartBlocker(
  cart: Cart,
  { shopOpen, pickupReady }: { shopOpen: boolean; pickupReady: boolean },
): CartBlocker | null {
  if (cart.lines.length === 0) return 'empty';
  if (!shopOpen) return 'closed';
  if (cart.lines.some((line) => line.soldOut)) return 'sold-out';
  return pickupReady ? null : 'pickup';
}

/** Mảng `items` gửi kèm POST /orders/preview và POST /orders. */
export function toOrderLines(cart: Cart) {
  return cart.lines.map(({ dishId, quantity, note }) => ({
    dishId,
    quantity,
    ...(note ? { note } : {}),
  }));
}

type CartState = Cart & {
  /** `replace`: người dùng đã đồng ý bỏ giỏ của quán khác. */
  add: (input: AddInput, options?: { replace?: boolean }) => AddResult;
  setQuantity: (dishId: string, quantity: number) => void;
  markSoldOut: (dishIds: string[]) => void;
  remove: (dishId: string) => void;
  clear: () => void;
  reconcile: (shopId: string, dishes: (DishLike & { isHidden?: boolean })[]) => void;
};

/** Bản lưu trên máy theo từng tài khoản nằm ở stores/draft.ts. */
export const useCart = create<CartState>((set, get) => ({
  ...emptyCart,
  add: (input, options) => {
    // Đọc state mới nhất lúc bấm, không dùng bản chụp từ lúc mở màn để thao tác cũ không ghi nhầm quán.
    const { shop, lines } = get();
    const result = addToCart(options?.replace ? emptyCart : { shop, lines }, input);
    if (result.ok) set(result.cart);
    return result;
  },
  setQuantity: (dishId, quantity) => set((state) => setLineQuantity(state, dishId, quantity)),
  markSoldOut: (dishIds) => set((state) => markSoldOut(state, dishIds)),
  remove: (dishId) => set((state) => removeFromCart(state, dishId)),
  clear: () => set(emptyCart),
  reconcile: (shopId, dishes) => {
    const { shop, lines } = get();
    const next = reconcileCart({ shop, lines }, shopId, dishes);
    if (next.lines !== lines) set(next);
  },
}));
