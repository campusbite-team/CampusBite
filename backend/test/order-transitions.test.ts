import assert from 'node:assert/strict';
import test from 'node:test';
import { ORDER_STATUSES } from '../src/models';
import { actionDetails, checkTransition, vietnamDay } from '../src/modules/orders/transitions';

test('all 98 state/role combinations enforce ownership of the action and forward motion', () => {
  const shopEdges = new Set([
    'PENDING:PREPARING',
    'PENDING:REJECTED',
    'PREPARING:DELIVERING',
    'DELIVERING:ARRIVED',
    'ARRIVED:COMPLETED',
  ]);
  for (const shop of [true, false]) {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        const apply = () => checkTransition(from, to, shop);
        const edge = from + ':' + to;
        if (shop ? shopEdges.has(edge) : edge === 'PENDING:CANCELLED') {
          assert.doesNotThrow(apply, edge);
        } else if (shop === (to === 'CANCELLED')) {
          assert.throws(apply, { status: 403 }, edge);
        } else {
          assert.throws(
            apply,
            {
              status: 409,
              response: {
                code: 'INVALID_TRANSITION',
                currentStatus: from,
                message: 'Không thể chuyển trạng thái. Tải lại đơn.',
              },
            },
            edge,
          );
        }
      }
    }
  }
});

test('ETA is measured from acceptance and forbidden on other actions', () => {
  const at = new Date('2026-12-21T16:58:00.123Z');
  for (const etaMinutes of [15, 20, 30]) {
    const result = actionDetails({ status: 'PREPARING', etaMinutes }, at);
    assert.equal(result.etaAt?.getTime(), at.getTime() + etaMinutes * 60000);
  }
  for (const status of ORDER_STATUSES) {
    if (status !== 'PREPARING')
      assert.throws(() => actionDetails({ status, etaMinutes: 20 }, at), { status: 400 });
    if (status !== 'REJECTED')
      assert.throws(() => actionDetails({ status, reason: 'X' }, at), { status: 400 });
  }
});

test('completed orders belong to exactly one local day across midnight in Vietnam', () => {
  const before = vietnamDay(Date.parse('2026-12-21T16:59:59.999Z'));
  const after = vietnamDay(Date.parse('2026-12-21T17:00:00.000Z'));
  assert.equal(before.lt.toISOString(), '2026-12-21T17:00:00.000Z');
  assert.deepEqual(before.lt, after.gte);
  assert.equal(after.lt.toISOString(), '2026-12-22T17:00:00.000Z');
});
