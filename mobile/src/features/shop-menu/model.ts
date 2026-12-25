import { z } from 'zod';

export const menuDish = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(200),
  price: z.number().int().min(1).max(10000000),
  imageUrl: z.url(),
  description: z.string(),
  isAvailable: z.boolean(),
  isHidden: z.boolean(),
});

export const shopMenu = z.array(menuDish);
export type MenuDish = z.infer<typeof menuDish>;

export const DISH_NAME_MAX = 200;
export const DISH_NOTE_MAX = 200;
const PRICE_MAX = 10000000;

export type DishInput = { name: string; price: number; description: string; imageUrl?: string };
export type DishForm = { name: string; price: string; description: string; imageUrl?: string };
export type DishErrors = Partial<Record<keyof DishForm, string>>;

/** Chấp nhận cách viết 55000, 55.000 và 55.000đ. */
export function parsePrice(text: string) {
  const digits = text.replace(/[\s.,đ]/gi, '');
  return /^[0-9]+$/.test(digits) ? Number(digits) : undefined;
}

export function checkDish(form: DishForm): { errors: DishErrors; input?: DishInput } {
  const errors: DishErrors = {};
  const name = form.name.trim();
  const price = parsePrice(form.price);
  const rawImage = form.imageUrl?.trim();
  if (!name) errors.name = 'Nhập tên món.';
  if (!form.price.trim()) errors.price = 'Nhập giá món.';
  else if (price === undefined || price < 1000 || price > PRICE_MAX)
    errors.price = 'Giá từ 1.000đ đến 10.000.000đ, ví dụ 35000.';
  if (rawImage) {
    const validUrl = /^https?:\/\//i.test(rawImage) && z.url().safeParse(rawImage).success;
    if (!validUrl) errors.imageUrl = 'Nhập link ảnh bắt đầu bằng https:// hoặc http://.';
  }
  if (Object.keys(errors).length || price === undefined) return { errors };
  return {
    errors,
    input: {
      name,
      price,
      description: form.description.trim(),
      ...(rawImage ? { imageUrl: rawImage } : {}),
    },
  };
}
