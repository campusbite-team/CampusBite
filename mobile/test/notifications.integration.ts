import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAxiosError } from 'axios';
import { bindDevice, inbox, resolveNotice, type Push } from '../src/features/notifications/api';
import { setOrderSession, type Session } from '../src/features/orders/session';
import { api, queryClient } from '../src/shared/api/client';

async function check() {
  const { base, actors, shopPush, studentPush } = JSON.parse(process.env.NOTICE_TEST!) as {
    base: string;
    actors: Session[];
    shopPush: Push;
    studentPush: Push;
  };
  assert.equal(new URL(base).hostname, '127.0.0.1');
  api.defaults.baseURL = base;
  const [a, b, shop, other] = actors;
  const device = randomUUID();
  const missing = (e: unknown) => isAxiosError(e) && e.response?.status === 404;
  setOrderSession(a);
  await bindDevice(a, device, 'ExpoPushToken[' + randomUUID() + ']');
  await bindDevice(a, device);
  const studentOrder = await resolveNotice(a, studentPush, true);
  assert.equal(studentOrder.status, 'COMPLETED'); // The notification was sent at PREPARING.
  const page = await queryClient.fetchInfiniteQuery(inbox(a));
  assert.equal(page.pages[0].items.find((item) => item.id === studentPush.eventId)?.isRead, true);
  await assert.rejects(resolveNotice(a, { ...studentPush, eventId: randomUUID() }, true), missing);
  setOrderSession(b);
  await assert.rejects(resolveNotice(b, studentPush, true), missing);
  setOrderSession(shop);
  assert.equal((await resolveNotice(shop, shopPush, true)).id, studentOrder.id);
  setOrderSession(other);
  await assert.rejects(resolveNotice(other, shopPush, true), missing);
  setOrderSession(null);
  console.log(
    'PASS #35 mobile + HTTP + PostgreSQL: device, inbox, stale event, both roles and cross-account denial',
  );
}
check().catch(() => {
  console.error('Notification integration failed');
  process.exitCode = 1;
});
