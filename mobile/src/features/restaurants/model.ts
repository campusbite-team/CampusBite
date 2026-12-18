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
