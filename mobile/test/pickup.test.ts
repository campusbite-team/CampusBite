import assert from 'node:assert/strict';
import test from 'node:test';
import { pickupPoints } from '../src/features/pickup/model';
import { retryRead } from '../src/shared/api/retry';
import { AxiosError } from 'axios';

test('invalid or missing IDs cannot appear as selectable pickup points', () => {
  assert.equal(pickupPoints.safeParse([{ name: 'Cổng B2' }]).success, false);
  assert.equal(pickupPoints.safeParse([{ id: 'R01', name: 'Quán' }]).success, false);
  assert.deepEqual(pickupPoints.parse([]), []);
});

test('retry transport failures twice but never retry schema errors or cancellation', () => {
  const offline = new AxiosError('offline', 'ERR_NETWORK');
  assert.equal(retryRead(0, offline), true);
  assert.equal(retryRead(2, offline), false);
  assert.equal(retryRead(0, new Error('schema')), false);
  assert.equal(retryRead(0, new AxiosError('cancel', 'ERR_CANCELED')), false);
});
