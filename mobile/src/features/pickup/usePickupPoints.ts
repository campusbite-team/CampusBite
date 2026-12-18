import { useQuery } from '@tanstack/react-query';
import { api } from '../../shared/api/client';
import { pickupPoints } from './model';

export function usePickupPoints() {
  return useQuery({
    queryKey: ['pickup-points'],
    queryFn: async ({ signal }) => {
      if (!api.defaults.baseURL) throw new Error('Thiếu EXPO_PUBLIC_API_URL');
      const { data } = await api.get<unknown>('/pickup-points', { signal });
      return pickupPoints.parse(data);
    },
  });
}
