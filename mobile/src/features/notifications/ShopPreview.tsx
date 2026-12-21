import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { api, requireApiUrl } from '../../shared/api/client';
import { Button } from '../../shared/ui/Button';
import { setOrderSession, useOrderSession } from '../orders/session';

async function testShop() {
  requireApiUrl();
  const { data } = await api.post<unknown>('/test/session/shop');
  return z
    .object({
      user: z.object({ id: z.uuid(), role: z.literal('SHOP') }),
      accessToken: z.string().min(1),
    })
    .parse(data);
}
export function ShopPreview() {
  const actor = useOrderSession((s) => s.actor);
  const login = useMutation({ mutationFn: testShop, gcTime: 0 });
  if (actor?.user.role === 'SHOP')
    return (
      <Button variant="secondary" label="Thoát phiên thử" onPress={() => setOrderSession(null)} />
    );
  return (
    <Button
      label={login.isError ? 'Thử lại phiên quán' : 'Mở phiên quán thử'}
      loading={login.isPending}
      onPress={() => login.mutate(undefined, { onSuccess: setOrderSession })}
    />
  );
}
