import { z } from 'zod';

// Theo schema Restaurant và response của GET /restaurants trong docs/api/openapi.yaml.
export const restaurant = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(200),
  imageUrl: z.url(),
  isOpen: z.boolean(),
  deliveryFee: z.number().int().min(0),
});

export const restaurantPage = z.object({
  items: z.array(restaurant),
  nextCursor: z.string().min(1).nullable(),
});

export type Restaurant = z.infer<typeof restaurant>;

// Theo schema Dish và GET /restaurants/{restaurantId}/dishes.
export const dish = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(200),
  price: z.number().int().min(1).max(10_000_000),
  description: z.string(),
  isAvailable: z.boolean(),
  imageUrl: z.url(),
  isHidden: z.boolean(),
});

export const menu = z.array(dish);

export type Dish = z.infer<typeof dish>;

/** Contract nói server đã loại món ẩn; vẫn lọc thêm ở máy để món ẩn không bao giờ chọn được. */
export function visibleDishes(items: Dish[]) {
  return items.filter((item) => !item.isHidden);
}

/** Chỉ đặt được khi quán đang mở và món còn bán. */
export function canOrder(shop: Pick<Restaurant, 'isOpen'>, item: Pick<Dish, 'isAvailable'>) {
  return shop.isOpen && item.isAvailable;
}

/** Lọc tại máy theo tên hoặc địa chỉ, không phân biệt dấu và hoa thường. */
export function matchRestaurant(item: Restaurant, keyword: string) {
  const needle = normalize(keyword);
  if (!needle) return true;
  return normalize(`${item.name} ${item.address}`).includes(needle);
}

function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}
