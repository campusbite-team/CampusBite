import { z } from 'zod';

export const pickupPoints = z.array(z.object({ id: z.uuid(), name: z.string().trim().min(1) }));

export type PickupPoint = z.infer<typeof pickupPoints>[number];

export type PickupState =
  | { kind: 'ready'; point: PickupPoint }
  /** Điểm đã lưu không còn trong danh sách của API: phải chọn lại. */
  | { kind: 'none' | 'gone' | 'unknown' };

/** Đối chiếu điểm đã lưu với danh sách mới. Chưa tải được danh sách thì chưa kết luận. */
export function resolvePickup(
  points: PickupPoint[] | undefined,
  selectedId: string | null,
): PickupState {
  if (!selectedId) return { kind: 'none' };
  if (!points) return { kind: 'unknown' };
  const point = points.find((item) => item.id === selectedId);
  return point ? { kind: 'ready', point } : { kind: 'gone' };
}
