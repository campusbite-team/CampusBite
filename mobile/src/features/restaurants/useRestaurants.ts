import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, requireApiUrl } from '../../shared/api/client';
import { useCart } from '../../stores/cart';
import { menu, restaurant, restaurantPage, type Restaurant } from './model';

const PAGE_SIZE = 20;

export const restaurantKeys = {
  lists: ['restaurants', 'list'] as const,
  /** Mỗi từ khoá và bộ lọc một danh sách riêng, tránh kết quả về muộn đè nhầm. */
  list: (q: string, openOnly?: boolean) =>
    [
      'restaurants',
      'list',
      { limit: PAGE_SIZE, q, ...(openOnly ? { openOnly: true } : {}) },
    ] as const,
  detail: (id: string) => ['restaurants', 'detail', id] as const,
  /** Khoá gồm id quán nên đổi quán không bao giờ hiện thực đơn của quán trước. */
  menu: (id: string) => ['restaurants', 'detail', id, 'dishes'] as const,
};

type Page = ReturnType<typeof restaurantPage.parse>;

/** Danh sách quán theo từ khoá và bộ lọc đang mở, tải thêm trang theo nextCursor. */
export function useRestaurants(q: string, options?: { openOnly?: boolean }) {
  const openOnly = options?.openOnly;
  return useInfiniteQuery({
    queryKey: restaurantKeys.list(q, openOnly),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam, signal }) => {
      requireApiUrl();
      const params = {
        limit: PAGE_SIZE,
        ...(q ? { q } : {}),
        ...(openOnly ? { openOnly: true } : {}),
        ...(pageParam ? { cursor: pageParam } : {}),
      };
      const { data } = await api.get<unknown>('/restaurants', { params, signal });
      return restaurantPage.parse(data);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** Chi tiết quán. Hiện ngay bản trong danh sách (nếu có) trong lúc tải bản mới. */
export function useRestaurant(id: string | undefined) {
  const client = useQueryClient();
  const lists = client.getQueriesData<InfiniteData<Page>>({ queryKey: restaurantKeys.lists });
  const fromList = lists.map(([, data]) => findInList(data, id)).find(Boolean);
  return useQuery({
    queryKey: restaurantKeys.detail(id ?? ''),
    enabled: !!id,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      requireApiUrl();
      const { data } = await api.get<unknown>(`/restaurants/${id}`, { signal });
      return restaurant.parse(data);
    },
    placeholderData: fromList,
  });
}

/**
 * Thực đơn của quán. Tình trạng còn/hết đổi thường xuyên nên luôn coi là cũ: TanStack tải lại khi app
 * về foreground, còn màn chi tiết quán chủ động tải lại khi người dùng quay về.
 * Mỗi lần có thực đơn mới thì cập nhật giá và tình trạng các món đang nằm trong giỏ.
 */
export function useMenu(id: string | undefined) {
  const query = useQuery({
    queryKey: restaurantKeys.menu(id ?? ''),
    enabled: !!id,
    staleTime: 0,
    queryFn: async ({ signal }) => {
      requireApiUrl();
      const { data } = await api.get<unknown>(`/restaurants/${id}/dishes`, { signal });
      return menu.parse(data);
    },
  });
  const reconcile = useCart((state) => state.reconcile);
  useEffect(() => {
    if (id && query.data) reconcile(id, query.data);
  }, [id, query.data, reconcile]);
  return query;
}

function findInList(data: InfiniteData<Page> | undefined, id: string | undefined) {
  if (!data || !id) return undefined;
  for (const page of data.pages) {
    const hit = page.items.find((item: Restaurant) => item.id === id);
    if (hit) return hit;
  }
  return undefined;
}
