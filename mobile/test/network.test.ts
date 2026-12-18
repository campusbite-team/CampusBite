import assert from 'node:assert/strict';
import test from 'node:test';
import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { createQueryClient } from '../src/shared/api/client';

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

// QueryClientProvider gọi mount() trong app; test phải tự gọi để client nghe sự kiện có mạng lại.
function mountedClient(t: { after: (fn: () => void) => void }) {
  const client = createQueryClient();
  client.mount();
  t.after(() => {
    onlineManager.setOnline(true);
    client.unmount();
    client.clear();
  });
  return client;
}

test('reads wait while offline and load once the connection returns', async (t) => {
  const client = mountedClient(t);
  let calls = 0;
  onlineManager.setOnline(false);
  const read = client.fetchQuery({ queryKey: ['restaurants'], queryFn: async () => ++calls });
  await tick();
  assert.equal(calls, 0);
  assert.equal(client.getQueryState(['restaurants'])?.fetchStatus, 'paused');
  onlineManager.setOnline(true);
  assert.equal(await read, 1);
});

test('a write sent offline fails at once and is never re-sent on reconnect', async (t) => {
  const client = mountedClient(t);
  let sent = 0;
  const createOrder = new MutationObserver(client, {
    mutationFn: async () => {
      sent += 1;
      throw new AxiosError('offline', 'ERR_NETWORK');
    },
  });
  onlineManager.setOnline(false);
  await assert.rejects(createOrder.mutate());
  onlineManager.setOnline(true);
  await client.resumePausedMutations();
  await tick();
  assert.equal(sent, 1);
});
