import { useMutation } from '@tanstack/react-query';
import { AppText } from '../../shared/ui/AppText';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { z } from 'zod';
import { api, requireApiUrl } from '../../shared/api/client';
import { setOrderSession } from './session';
import { s } from './ui';

// Only the loopback test server in backend/test provides this endpoint.
async function testSession(student: 'A' | 'B') {
  requireApiUrl();
  const { data } = await api.post<unknown>('/test/session/' + student);
  return z
    .object({
      user: z.object({ id: z.uuid(), role: z.literal('STUDENT') }),
      accessToken: z.string().min(1),
    })
    .parse(data);
}
export function PreviewLogin() {
  const login = useMutation({ mutationFn: testSession, gcTime: 0 });
  return (
    <Card style={s.card}>
      <AppText style={s.name}>Dữ liệu thử nghiệm</AppText>
      {login.isError && (
        <AppText accessibilityRole="alert" style={s.body}>
          Không kết nối được máy chủ thử nghiệm.
        </AppText>
      )}
      {login.isPending ? (
        <AppText style={s.body}>Đang mở phiên…</AppText>
      ) : (
        (['A', 'B'] as const).map((key) => (
          <Button
            key={key}
            label={'Sinh viên ' + key}
            onPress={() => login.mutate(key, { onSuccess: setOrderSession })}
          />
        ))
      )}
    </Card>
  );
}
