import { Redirect } from 'expo-router';
import { useRole } from '../src/stores/role';

export default function Index() {
  const role = useRole((state) => state.role);
  return <Redirect href={role === 'shop' ? '/shop' : '/student'} />;
}
