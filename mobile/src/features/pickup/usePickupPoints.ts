import { useQuery } from '@tanstack/react-query';
import { api, requireApiUrl } from '../../shared/api/client';
import { usePickupSelection } from '../../stores/pickup';
import { pickupPoints, resolvePickup } from './model';

export function usePickupPoints() {
  return useQuery({
    queryKey: ['pickup-points'],
    queryFn: async ({ signal }) => {
      requireApiUrl();
      const { data } = await api.get<unknown>('/pickup-points', { signal });
      return pickupPoints.parse(data);
    },
  });
}

export function usePickup() {
  const { data } = usePickupPoints();
  const selectedId = usePickupSelection((state) => state.selectedId);
  return resolvePickup(data, selectedId);
}

/** Tên điểm nhận đang chọn, hoặc undefined nếu chưa chọn / chưa tải xong. */
export function useSelectedPickupName() {
  const pickup = usePickup();
  return pickup.kind === 'ready' ? pickup.point.name : undefined;
}
