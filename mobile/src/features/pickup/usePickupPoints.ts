import { useQuery } from '@tanstack/react-query';
import { api, requireApiUrl } from '../../shared/api/client';
import { usePickupSelection } from '../../stores/pickup';
import { pickupPoints } from './model';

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

/** Tên điểm nhận đang chọn, hoặc undefined nếu chưa chọn / chưa tải xong. */
export function useSelectedPickupName() {
  const { data } = usePickupPoints();
  const selectedId = usePickupSelection((state) => state.selectedId);
  return data?.find((point) => point.id === selectedId)?.name;
}
