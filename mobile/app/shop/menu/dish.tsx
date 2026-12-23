import { useLocalSearchParams } from 'expo-router';
import DishFormScreen from '../../../src/features/shop-menu/screens/DishFormScreen';

/** Không có `id` là thêm món mới. */
export default function DishRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <DishFormScreen key={id} dishId={id} />;
}
