import { useLocalSearchParams } from 'expo-router';
import OrderScreen from '../../src/features/orders/OrderScreen';
import { useOrderSession } from '../../src/features/orders/session';

export default function OrderRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useOrderSession((state) => state.session);
  return session ? <OrderScreen session={session} id={id} /> : null;
}
