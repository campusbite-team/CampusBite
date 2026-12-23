import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dismissPrompt, promptAction, promptDismissed } from '../src/features/notifications/prompt';
import { detailLabels } from '../src/features/orders/model';

test('chỉ đơn hoàn tất được gọi là biên lai', () => {
  assert.equal(detailLabels('PENDING').title, 'Theo dõi đơn');
  assert.equal(detailLabels('ARRIVED').link, 'Theo dõi đơn');
  assert.deepEqual(detailLabels('COMPLETED'), { title: 'Biên lai', link: 'Xem biên lai' });
  for (const status of ['REJECTED', 'CANCELLED'] as const)
    assert.deepEqual(detailLabels(status), { title: 'Chi tiết đơn', link: 'Xem chi tiết' });
});

test('chỉ nhắc bật thông báo khi chưa có quyền', () => {
  assert.equal(promptAction('ask'), 'enable');
  assert.equal(promptAction('denied'), 'enable');
  assert.equal(promptAction('blocked'), 'settings');
  for (const state of [undefined, 'ready', 'granted', 'error', 'unconfigured'] as const)
    assert.equal(promptAction(state), undefined);
});

test('"Để sau" được nhớ riêng cho từng tài khoản', () => {
  const disk = new Map<string, string>();
  const files = {
    read: (name: string) => disk.get(name) ?? null,
    write: (name: string, value: string) => void disk.set(name, value),
    remove: (name: string) => void disk.delete(name),
  };
  assert.equal(promptDismissed(files, 'a'), false);
  dismissPrompt(files, 'a');
  assert.equal(promptDismissed(files, 'a'), true);
  assert.equal(promptDismissed(files, 'b'), false);
});
