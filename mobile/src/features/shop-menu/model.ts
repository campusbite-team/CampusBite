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
