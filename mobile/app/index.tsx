import { Redirect } from 'expo-router';
import { homeOf } from '../src/features/auth/model';
import { useCurrentUser } from '../src/features/auth/session';

/** Điểm vào và điểm quay về khi mở màn không đúng vai: chưa đăng nhập thì sang màn đăng nhập. */
export default function Index() {
  const user = useCurrentUser();
  return <Redirect href={user ? homeOf(user) : '/login'} />;
}
