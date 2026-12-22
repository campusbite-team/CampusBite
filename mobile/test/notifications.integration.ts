import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAxiosError } from 'axios';
import {
  bindDevice,
  inbox,
  resolveNotice,
  type Actor,
  type Push,
} from '../src/features/notifications/api';
import { api, configureAuth, queryClient } from '../src/shared/api/client';

type Login = { accessToken: string; user: Pick<Actor, 'id' | 'role'> };

async function check() {
  const { base, actors, shopPush, studentPush } = JSON.parse(process.env.NOTICE_TEST!) as {
    base: string;
    actors: Login[];
    shopPush: Push;
    studentPush: Push;
  };
  assert.equal(new URL(base).hostname, '127.0.0.1');
  api.defaults.baseURL = base;
  const [a, b, shop, other] = actors;
  const device = randomUUID();
  let accessToken = a.accessToken;
  configureAuth({
    accessToken: () => accessToken,
    epoch: () => 0,
    refresh: () => Promise.resolve(undefined),
  });
  const open = (login: Login, push: Push) => {
    accessToken = login.accessToken;
    return resolveNotice(login.user, push, true, () => true);
  };
  const missing = (e: unknown) => isAxiosError(e) && e.response?.status === 404;
  await bindDevice(device, 'ExpoPushToken[' + randomUUID() + ']');
  await bindDevice(device);
  const studentOrder = await open(a, studentPush);
  assert.equal(studentOrder.status, 'COMPLETED'); // The notification was sent at PREPARING.
  const page = await queryClient.fetchInfiniteQuery(inbox(a.user));
  assert.equal(page.pages[0].items.find((item) => item.id === studentPush.eventId)?.isRead, true);
  await assert.rejects(open(a, { ...studentPush, eventId: randomUUID() }), missing);
  await assert.rejects(open(b, studentPush), missing);
  assert.equal((await open(shop, shopPush)).id, studentOrder.id);
  await assert.rejects(open(other, shopPush), missing);
  console.log(
    'PASS #35 mobile + HTTP + PostgreSQL: device, inbox, stale event, both roles and cross-account denial',
  );
}
check().catch(() => {
  console.error('Notification integration failed');
  process.exitCode = 1;
});
