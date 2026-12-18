import assert from 'node:assert/strict';
import test from 'node:test';
import { createOrder, transitionOrder } from '../src/store';

test('customer cannot cancel an order after the shop accepts it', () => {
  const order = createOrder({
    restaurantId: 'R01',
    customerName: 'Test',
    phone: '0000000000',
    address: 'Cổng B2',
    items: [{ dishId: 'D01', quantity: 1 }],
  });
  transitionOrder(order.id, 'ACCEPTED', { shopId: 'R01' });
  assert.throws(() => transitionOrder(order.id, 'CANCELLED', {}), { status: 409 });
  assert.equal(order.status, 'ACCEPTED');
  assert.deepEqual(
    order.statusHistory.map((e) => e.status),
    ['PENDING', 'ACCEPTED'],
  );
});
