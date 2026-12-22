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
  /** Lần tải thực đơn gần nhất cho thấy món đã hết hoặc bị ẩn. Giỏ (#20) yêu cầu bỏ trước khi đặt. */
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
  remove: (dishId: string) => void;
  clear: () => void;
  reconcile: (shopId: string, dishes: (DishLike & { isHidden?: boolean })[]) => void;
};

/** Giỏ chỉ giữ trong RAM của phiên hiện tại; có lưu lại sau khi tắt app hay không sẽ quyết ở #20. */
export const useCart = create<CartState>((set, get) => ({
  ...emptyCart,
  add: (input, options) => {
    // Đọc state mới nhất lúc bấm, không dùng bản chụp từ lúc mở màn để thao tác cũ không ghi nhầm quán.
    const { shop, lines } = get();
    const result = addToCart(options?.replace ? emptyCart : { shop, lines }, input);
    if (result.ok) set(result.cart);
    return result;
  },
  remove: (dishId) => set((state) => removeFromCart(state, dishId)),
  clear: () => set(emptyCart),
  reconcile: (shopId, dishes) => {
    const { shop, lines } = get();
    const next = reconcileCart({ shop, lines }, shopId, dishes);
    if (next.lines !== lines) set(next);
  },
}));
