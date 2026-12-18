import { useQuery } from '@tanstack/react-query';
import { api, requireApiUrl } from '../../shared/api/client';
import { restaurantPage } from './model';

/** Trang đầu danh sách quán. Phân trang theo nextCursor làm ở #19. */
export function useRestaurants() {
  return useQuery({
    queryKey: ['restaurants', { limit: 20 }],
    queryFn: async ({ signal }) => {
      requireApiUrl();
      const { data } = await api.get<unknown>('/restaurants', { params: { limit: 20 }, signal });
      return restaurantPage.parse(data);
    },
  });
}
