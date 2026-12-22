import { useLocalSearchParams } from 'expo-router';
import { useCurrentUser } from '../../src/features/auth/session';
import OrderScreen from '../../src/features/orders/OrderScreen';

export default function OrderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useCurrentUser();
  return user ? <OrderScreen userId={user.id} id={id} /> : null;
}
