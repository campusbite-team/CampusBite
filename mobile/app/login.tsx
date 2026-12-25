import { useLocalSearchParams } from 'expo-router';
import LoginScreen from '../src/features/auth/LoginScreen';

/** `registered` là email vừa đăng ký xong mà chưa đăng nhập được; `key` để ô email nhận giá trị mới. */
export default function Login() {
  const { registered } = useLocalSearchParams<{ registered?: string }>();
  return <LoginScreen key={registered} registered={registered} />;
}
