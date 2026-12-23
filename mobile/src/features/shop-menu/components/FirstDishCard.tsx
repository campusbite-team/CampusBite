import { useRouter } from 'expo-router';
import { NoticeCard } from '../../../shared/ui/NoticeCard';
import type { ShopMenuKey } from '../api/shopMenu';
import { useShopMenu, useShopMenuKey } from '../useShopMenu';

/** Quán mới đăng ký chưa có món: chỉ đường tới việc cần làm đầu tiên. */
export function FirstDishCard() {
  const queryKey = useShopMenuKey();
  return queryKey ? <Hint queryKey={queryKey} /> : null;
}

function Hint({ queryKey }: { queryKey: ShopMenuKey }) {
  const router = useRouter();
  const { data } = useShopMenu(queryKey);
  if (data?.length !== 0) return null;
  return (
    <NoticeCard
      icon="menu"
      title="Thêm món đầu tiên"
      detail="Quán hiện với sinh viên sau khi có món. Chạm để thêm, rồi bật Nhận đơn."
      onPress={() => router.navigate('/shop/menu')}
    />
  );
}
