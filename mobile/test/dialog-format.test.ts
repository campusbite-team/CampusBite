import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatTime } from '../src/shared/format';
import { confirmAction, notify, useDialog } from '../src/shared/ui/dialog';

const request = () => useDialog.getState().request;

test('giờ trong ngày chỉ ghi giờ, khác ngày có thêm ngày tháng', () => {
  const at = new Date(2026, 11, 2, 9, 5).toISOString();
  assert.equal(formatTime(at, new Date(2026, 11, 2, 23, 59)), '09:05');
  assert.equal(formatTime(at, new Date(2026, 11, 3, 0, 1)), '09:05, 02/12/2026');
});

test('hộp thoại trả lời đúng lựa chọn rồi đóng lại', async () => {
  const options = { title: 'Xóa giỏ hàng?', message: 'Bỏ 2 món.', confirm: 'Xóa giỏ' };
  const agreed = confirmAction(options);
  assert.equal(request()?.close, 'Quay lại');
  request()?.done(true);
  assert.equal(await agreed, true);
  assert.equal(request(), null);

  const declined = confirmAction(options);
  request()?.done(false);
  assert.equal(await declined, false);
});

test('mở hộp thoại mới thì hộp cũ coi như không đồng ý', async () => {
  const first = confirmAction({ title: 'Một', message: '', confirm: 'Có' });
  notify('Hai', '');
  assert.equal(await first, false);
  assert.equal(request()?.title, 'Hai');
  assert.equal(request()?.confirm, undefined);
  request()?.done(false);
});
