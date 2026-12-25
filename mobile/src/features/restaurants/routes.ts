// Chi tiết quán và món nằm trên root stack (app/restaurants/) để ẩn thanh tab khi vào sâu.
export const shopHref = (shopId: string) => `/restaurants/${shopId}` as const;
export const dishHref = (shopId: string, dishId: string) =>
  `/restaurants/${shopId}/dishes/${dishId}` as const;
/** Sửa món từ giỏ: xong thì quay lại giỏ thay vì dừng ở thực đơn. */
export const editDishHref = (shopId: string, dishId: string) =>
  `${dishHref(shopId, dishId)}?from=cart` as const;
