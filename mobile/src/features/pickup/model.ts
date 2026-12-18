import { z } from 'zod';

export const pickupPoints = z.array(z.object({ id: z.uuid(), name: z.string().trim().min(1) }));
